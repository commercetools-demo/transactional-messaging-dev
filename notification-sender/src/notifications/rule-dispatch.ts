import type { Message } from '@commercetools/platform-sdk';
import { recipientsOf } from '../utils/customer.utils';
import { buildRuleContext } from '../rules-engine/context/rule-context';
import { selectActions } from '../rules-engine/rules/select-actions';
import type { ActionSelection, RuleEvaluation, StoredRule } from '../rules-engine/rules/select-actions';
import type { MessageSubject } from '../subjects/load-subject';
import { buildNotificationContext } from './build-data';
import { hasSmsConsent } from './consent';
import {
  runChannel,
  sendEmailTemplate,
  sendSmsTemplate,
  type ChannelOutcome,
  type SendDependencies,
} from './dispatch';
import type { Channel } from './keys';

export type RuleDispatchResult = {
  outcomes: ChannelOutcome[];
  evaluations: RuleEvaluation[];
  selections: ActionSelection[];
};

const CHANNEL_ORDER: Channel[] = ['email', 'sms'];

const allSkipped = (): ChannelOutcome[] =>
  CHANNEL_ORDER.map((channel): ChannelOutcome => ({ channel, status: 'skipped', reason: 'no-rule' }));

/**
 * Rules mode. Order of work matters: recipients and consent are computed without side effects, the rules are
 * evaluated, and only when an action was selected is the template data built (which may mint a token).
 * SMS consent is checked inside sendSmsTemplate whatever the rules say.
 */
export const dispatchByRules = async (input: {
  message: Message;
  subject: MessageSubject;
  rules: StoredRule[];
  languages: string[];
  /** Localized texts depend on the locale the template data picked, so they load after it is built. */
  loadMessages: (locale: string) => Promise<Record<string, unknown> | undefined>;
  deps: Omit<SendDependencies, 'messages'>;
}): Promise<RuleDispatchResult> => {
  const { message, subject, rules, languages, deps } = input;
  const { order, customer } = subject;
  const smsConsent = hasSmsConsent(deps.channels.sms?.consentCustomField, { notification: 'order-event', locale: '', templateData: {}, recipients: {}, customer, order });
  const ruleContext = buildRuleContext({
    message,
    order,
    customer,
    recipients: recipientsOf(customer, order),
    smsConsent,
    stateKeys: subject.stateKeys,
  });
  const { selections, evaluations } = selectActions(rules, ruleContext);
  if (selections.length === 0) return { outcomes: allSkipped(), evaluations, selections };

  const notification = await buildNotificationContext(message, subject, languages);
  if (!notification) return { outcomes: allSkipped(), evaluations, selections };

  const sendDeps: SendDependencies = { ...deps, messages: await input.loadMessages(notification.locale) };
  const fit = { resourceTypeId: subject.resourceTypeId, messageType: message.type };
  const outcomes: ChannelOutcome[] = [];
  for (const channel of CHANNEL_ORDER) {
    const selection = selections.find((s) => s.channel === channel);
    if (!selection) {
      outcomes.push({ channel, status: 'skipped', reason: 'no-rule' });
      continue;
    }
    outcomes.push(
      await runChannel(channel, () =>
        channel === 'email'
          ? sendEmailTemplate(notification, selection.templateKey, sendDeps, fit)
          : sendSmsTemplate(notification, selection.templateKey, sendDeps, fit)
      )
    );
  }
  return { outcomes, evaluations, selections };
};
