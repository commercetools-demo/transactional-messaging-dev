import { logger } from '../utils/logger.utils';
import { classifyError } from '../errors/classify';
import { DeliveryError, type Correlation, type FailureKind } from '../providers/types';
import type { Providers } from '../providers';
import type { ChannelConfiguration } from '../utils/config.utils';
import { renderSms, SMS_MAX_LENGTH } from '../sms/render-sms';
import { renderEmailHtml, renderSubject, templateDataOf } from './render-email';
import { hasSmsConsent } from './consent';
import type { NotificationContext } from './context';
import { isNotificationKey, type Channel } from './keys';
import { templateFitsTrigger } from '../rules-engine/catalog/data-profiles';
import type { SupportedResourceType } from '../rules-engine/catalog/message-types';
import { resolveTemplate } from './resolve';
import type { NotificationMapping } from '../mappings/notification-mapping';
import type { NotificationTemplate } from '../templates/notification-template';
import type { TemplateLookup } from '../templates/template-store';

export type SkipReason =
  | 'no-template'
  | 'disabled'
  | 'mapping-outdated'
  | 'template-missing'
  | 'template-invalid'
  | 'no-recipient'
  | 'no-consent'
  | 'channel-not-configured'
  | 'no-rule'
  | 'template-not-for-message';

export type ChannelOutcome =
  | { channel: Channel; status: 'sent'; providerId?: string }
  | { channel: Channel; status: 'skipped'; reason: SkipReason }
  | { channel: Channel; status: 'failed'; kind: FailureKind; reason: string };

/** What sending one template needs. Rules mode passes only this. */
export type SendDependencies = {
  loadTemplate: (key: string) => Promise<TemplateLookup>;
  providers: Providers;
  channels: ChannelConfiguration;
  /** Localized texts, exposed to templates as `messages`. */
  messages?: Record<string, unknown>;
  messageId: string;
  resourceId: string;
};

export type DispatchDependencies = SendDependencies & {
  mappings: ReadonlyMap<string, NotificationMapping>;
  /** Keys of mappings from an earlier version (they pointed to SendGrid templates). */
  outdatedMappings?: ReadonlySet<string>;
};

/**
 * Rules mode only: the message the template is sent for. A template written for a data profile that does not
 * fit the message (for example after the template was edited) is skipped, never sent with missing variables.
 */
export type TemplateFit = { resourceTypeId: SupportedResourceType; messageType: string };

const correlationOf = (context: NotificationContext, deps: SendDependencies): Correlation => ({
  messageId: deps.messageId,
  resourceId: deps.resourceId,
  notification: context.notification,
});

/** Runs one channel. A failure in one channel never prevents the other channel from running. */
export const runChannel = async (
  channel: Channel,
  send: () => Promise<ChannelOutcome>
): Promise<ChannelOutcome> => {
  try {
    return await send();
  } catch (error) {
    if (error instanceof DeliveryError) {
      return { channel, status: 'failed', kind: error.kind, reason: error.message };
    }
    // Unknown errors: classify by any HTTP status; no status (network, timeout) is transient.
    return { channel, status: 'failed', kind: classifyError(error), reason: 'unexpected-error' };
  }
};

/** Loads the mapped template and checks it is one for this channel. */
const templateFor = async (
  channel: Channel,
  templateKey: string,
  deps: SendDependencies
): Promise<NotificationTemplate | ChannelOutcome> => {
  const lookup = await deps.loadTemplate(templateKey);
  if (lookup.status === 'missing') return { channel, status: 'skipped', reason: 'template-missing' };
  if (lookup.status === 'invalid' || lookup.template.channel !== channel) {
    return { channel, status: 'skipped', reason: 'template-invalid' };
  }
  return lookup.template;
};

const fitsMessage = (template: NotificationTemplate, fit: TemplateFit): boolean =>
  templateFitsTrigger(template.notification, { resourceTypeId: fit.resourceTypeId, messageTypes: [fit.messageType] });

const isOutcome = (value: NotificationTemplate | ChannelOutcome): value is ChannelOutcome => 'status' in value;

const sendEmail = async (context: NotificationContext, deps: DispatchDependencies): Promise<ChannelOutcome> => {
  if (!isNotificationKey(context.notification)) return { channel: 'email', status: 'skipped', reason: 'no-template' };
  const resolution = resolveTemplate(context.notification, 'email', deps.mappings, deps.outdatedMappings);
  if (resolution.type === 'skip') return { channel: 'email', status: 'skipped', reason: resolution.reason };
  return sendEmailTemplate(context, resolution.templateKey, deps);
};

/** Sends one email template, whichever way it was chosen (mapping or rule). */
export const sendEmailTemplate = async (
  context: NotificationContext,
  templateKey: string,
  deps: SendDependencies,
  fit?: TemplateFit
): Promise<ChannelOutcome> => {
  const provider = deps.providers.email;
  if (!provider) {
    logger.warn('Email channel not configured', { notification: context.notification });
    return { channel: 'email', status: 'skipped', reason: 'channel-not-configured' };
  }
  if (!context.recipients.email) return { channel: 'email', status: 'skipped', reason: 'no-recipient' };

  const template = await templateFor('email', templateKey, deps);
  if (isOutcome(template)) return template;
  if (template.channel !== 'email') return { channel: 'email', status: 'skipped', reason: 'template-invalid' };
  if (fit && !fitsMessage(template, fit)) return { channel: 'email', status: 'skipped', reason: 'template-not-for-message' };

  const data = templateDataOf(context.templateData, deps.messages);
  let subject: string;
  let html: string;
  try {
    subject = renderSubject(template.subject, data);
    html = renderEmailHtml(template.html, data);
  } catch {
    return { channel: 'email', status: 'failed', kind: 'permanent', reason: 'template-render-failed' };
  }

  await provider.send({ to: [context.recipients.email], subject, html, correlation: correlationOf(context, deps) });
  return { channel: 'email', status: 'sent' };
};

const sendSms = async (context: NotificationContext, deps: DispatchDependencies): Promise<ChannelOutcome> => {
  if (!isNotificationKey(context.notification)) return { channel: 'sms', status: 'skipped', reason: 'no-template' };
  const resolution = resolveTemplate(context.notification, 'sms', deps.mappings, deps.outdatedMappings);
  if (resolution.type === 'skip') return { channel: 'sms', status: 'skipped', reason: resolution.reason };
  return sendSmsTemplate(context, resolution.templateKey, deps);
};

/** Sends one SMS template, whichever way it was chosen. Consent is always checked here, never by a rule. */
export const sendSmsTemplate = async (
  context: NotificationContext,
  templateKey: string,
  deps: SendDependencies,
  fit?: TemplateFit
): Promise<ChannelOutcome> => {
  const provider = deps.providers.sms;
  if (!provider) {
    logger.warn('SMS channel not configured', { notification: context.notification });
    return { channel: 'sms', status: 'skipped', reason: 'channel-not-configured' };
  }
  if (!context.recipients.phone) return { channel: 'sms', status: 'skipped', reason: 'no-recipient' };
  if (!hasSmsConsent(deps.channels.sms?.consentCustomField, context)) {
    return { channel: 'sms', status: 'skipped', reason: 'no-consent' };
  }

  const template = await templateFor('sms', templateKey, deps);
  if (isOutcome(template)) return template;
  if (template.channel !== 'sms') return { channel: 'sms', status: 'skipped', reason: 'template-invalid' };
  if (fit && !fitsMessage(template, fit)) return { channel: 'sms', status: 'skipped', reason: 'template-not-for-message' };

  let body: string;
  try {
    body = renderSms(template.text, templateDataOf(context.templateData, deps.messages));
  } catch {
    return { channel: 'sms', status: 'failed', kind: 'permanent', reason: 'template-render-failed' };
  }
  if (body.length > SMS_MAX_LENGTH) {
    logger.warn('SMS body truncated', { notification: context.notification, length: body.length });
    body = body.slice(0, SMS_MAX_LENGTH);
  }

  const result = await provider.send({
    to: context.recipients.phone,
    body,
    correlation: correlationOf(context, deps),
  });
  return { channel: 'sms', status: 'sent', providerId: result.sid };
};

/** Email first, then SMS. Each channel has its own try/catch, so a failure in one never blocks the other. */
export const dispatchNotification = async (
  context: NotificationContext,
  deps: DispatchDependencies
): Promise<ChannelOutcome[]> => [
  await runChannel('email', () => sendEmail(context, deps)),
  await runChannel('sms', () => sendSms(context, deps)),
];

/**
 * Retry only when nothing was delivered, so a channel that succeeded is never sent twice on redelivery.
 * Acknowledge with 204 when any channel sent. Request a redelivery (503) only when no channel sent and
 * at least one failed transiently. Everything else is acknowledged.
 */
export const decideAck = (outcomes: ChannelOutcome[]): 204 | 503 => {
  if (outcomes.some((outcome) => outcome.status === 'sent')) return 204;
  if (outcomes.some((outcome) => outcome.status === 'failed' && outcome.kind === 'transient')) return 503;
  return 204;
};
