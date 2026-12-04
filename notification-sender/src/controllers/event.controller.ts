import type { Request, Response } from 'express';
import type { Message } from '@commercetools/platform-sdk';
import { logger } from '../utils/logger.utils';
import { decodeEnvelope, InvalidEnvelopeError } from '../events/envelope';
import { isSelfCreated } from '../events/self-change';
import { classifyError } from '../errors/classify';
import { readChannelConfiguration } from '../utils/config.utils';
import { loadAdditionalLocalizations } from '../utils/localization.utils';
import { getProject } from '../ctp/project';
import { loadMappings } from '../mappings/mapping-store';
import { loadTemplate } from '../templates/template-store';
import { getProviders } from '../providers';
import { decideAck, dispatchNotification, type ChannelOutcome } from '../notifications/dispatch';
import { buildDedicatedContext } from '../notifications/build-data';
import { dispatchByRules } from '../notifications/rule-dispatch';
import { loadRoutingSettings } from '../settings/settings-store';
import { loadRules } from '../rules/rule-store';
import { loadMessageSubject } from '../subjects/load-subject';
import { isSupportedMessageType } from '../rules-engine/catalog/message-types';

const logOutcome = (base: Record<string, unknown>, outcome: ChannelOutcome) => {
  const fields: Record<string, unknown> = { ...base, channel: outcome.channel, status: outcome.status };
  if (outcome.status === 'skipped' || outcome.status === 'failed') fields.reason = outcome.reason;
  if (outcome.status === 'sent' && outcome.providerId) fields.providerId = outcome.providerId;
  if (outcome.status === 'failed') {
    logger.error('Notification outcome', { ...fields, kind: outcome.kind });
  } else {
    logger.info('Notification outcome', fields);
  }
};

/** Rules mode: any catalog message, evaluated against the rules stored in the Project. */
const handleByRules = async (
  message: Message,
  log: Record<string, unknown>,
  languages: string[],
  response: Response
) => {
  if (!isSupportedMessageType(message.type)) {
    logger.info('Message type not supported', log);
    response.status(200).send();
    return;
  }
  const subject = await loadMessageSubject(message);
  if (!subject) {
    logger.info('Resource no longer exists', log);
    response.status(200).send();
    return;
  }
  const { rules, invalidKeys } = await loadRules();
  const { outcomes, evaluations, selections } = await dispatchByRules({
    message,
    subject,
    rules,
    languages,
    loadMessages: (locale) => loadAdditionalLocalizations(message.type, locale, languages, true),
    deps: {
      loadTemplate,
      providers: getProviders(),
      channels: readChannelConfiguration(),
      messageId: message.id,
      resourceId: message.resource.id,
    },
  });
  // Rule keys, template keys and outcomes only: never the context, the trace values or the template data.
  logger.info('Rules evaluated', {
    ...log,
    matched: evaluations.filter((e) => e.result === 'matched').map((e) => e.key),
    selections: selections.map(({ channel, ruleKey, templateKey }) => ({ channel, ruleKey, templateKey })),
    invalidRules: invalidKeys,
  });
  outcomes.forEach((outcome) => logOutcome(log, outcome));
  response.status(decideAck(outcomes)).send();
};

/**
 * Event endpoint. Acknowledgement rules (the broker redelivers on any non-2xx):
 *  - 204 at least one channel sent, or nothing needed sending (skipped channels are logged)
 *  - 200 not for us, self-created, invalid envelope, or a permanent failure (logged, never retried)
 *  - 503 no channel sent and at least one transient failure (network, timeout, 429, 5xx)
 */
export const post = async (request: Request, response: Response) => {
  let message: Message;
  try {
    message = decodeEnvelope(request.body);
  } catch (error) {
    if (error instanceof InvalidEnvelopeError) {
      logger.info('Acknowledging delivery that is not a commercetools message', {
        reason: error.message,
      });
      response.status(200).send();
      return;
    }
    throw error;
  }

  const log = {
    messageId: message.id,
    type: message.type,
    resourceId: message.resource.id,
    sequenceNumber: message.sequenceNumber,
  };

  if (isSelfCreated(message)) {
    logger.info('Ignoring change made by this connector', log);
    response.status(200).send();
    return;
  }

  try {
    const { languages } = await getProject();
    const routing = await loadRoutingSettings();
    if (routing.mode === 'rules') {
      await handleByRules(message, log, languages, response);
      return;
    }
    const context = await buildDedicatedContext(message, languages);
    if (!context) {
      logger.info('No notification configured for message type', log);
      response.status(200).send();
      return;
    }

    const { mappings, outdated } = await loadMappings();
    const messages = await loadAdditionalLocalizations(message.type, context.locale, languages, true);
    const outcomes = await dispatchNotification(context, {
      mappings,
      outdatedMappings: outdated,
      loadTemplate,
      providers: getProviders(),
      channels: readChannelConfiguration(),
      messages,
      messageId: message.id,
      resourceId: message.resource.id,
    });

    const base = { ...log, notification: context.notification };
    outcomes.forEach((outcome) => logOutcome(base, outcome));
    response.status(decideAck(outcomes)).send();
  } catch (error) {
    const kind = classifyError(error);
    logger.error('Notification failed', {
      ...log,
      kind,
      error: (error as Error).message,
    });
    response.status(kind === 'transient' ? 503 : 200).send();
  }
};
