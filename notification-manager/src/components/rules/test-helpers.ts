import {
  buildRuleContext,
  selectActions,
  type ComparisonTrace,
  type RuleEvaluation,
  type StoredRule,
} from '../../shared/rules-engine';
import type { Channel } from '../../shared/notifications/keys';

export type TestInput = {
  messageType: string;
  resourceTypeId: 'order' | 'customer' | 'customer-password-token';
  hasEmail: boolean;
  hasPhone: boolean;
  smsConsent: boolean;
  from?: string;
  to?: string;
};

export type ChannelOutcome =
  | {
      channel: Channel;
      status: 'selected';
      ruleKey: string;
      templateKey: string;
    }
  | { channel: Channel; status: 'no-rule' }
  | { channel: Channel; status: 'no-recipient' }
  | { channel: Channel; status: 'no-consent' };

export type TestResult = {
  outcomes: ChannelOutcome[];
  evaluations: RuleEvaluation[];
  /** Trace of one rule, for the badges in the builder. */
  traceOf: (key: string) => ComparisonTrace[] | undefined;
};

const EXAMPLE_EMAIL = 'customer@example.com';
const EXAMPLE_PHONE = '+491761234567';

/**
 * Runs the connector's own selection on a described message. It knows nothing about an order's lines or
 * addresses, so conditions on those fields see a missing value.
 */
export const runTest = (
  rules: readonly StoredRule[],
  input: TestInput
): TestResult => {
  const message = {
    type: input.messageType,
    resource: { typeId: input.resourceTypeId, id: 'test' },
    ...(input.messageType === 'OrderStateChanged'
      ? { oldOrderState: input.from, orderState: input.to }
      : {}),
    ...(input.messageType === 'OrderShipmentStateChanged'
      ? { oldShipmentState: input.from, shipmentState: input.to }
      : {}),
    ...(input.messageType === 'OrderPaymentStateChanged'
      ? { oldPaymentState: input.from, paymentState: input.to }
      : {}),
    ...(input.messageType === 'OrderStateTransition'
      ? {
          oldState: input.from
            ? { typeId: 'state', id: input.from }
            : undefined,
          state: input.to ? { typeId: 'state', id: input.to } : undefined,
        }
      : {}),
  };
  // For a transition the "id" is the State key itself, so the map is the identity.
  const stateKeys = Object.fromEntries(
    [input.from, input.to]
      .filter((k): k is string => Boolean(k))
      .map((k) => [k, k])
  );
  const context = buildRuleContext({
    message: message as never,
    recipients: {
      email: input.hasEmail ? EXAMPLE_EMAIL : undefined,
      phone: input.hasPhone ? EXAMPLE_PHONE : undefined,
    },
    smsConsent: input.smsConsent,
    stateKeys,
  });
  const { selections, evaluations } = selectActions(rules, context);
  const outcomes = (['email', 'sms'] as const).map(
    (channel): ChannelOutcome => {
      const selection = selections.find((s) => s.channel === channel);
      if (!selection) return { channel, status: 'no-rule' };
      if (channel === 'email' && !input.hasEmail)
        return { channel, status: 'no-recipient' };
      if (channel === 'sms' && !input.hasPhone)
        return { channel, status: 'no-recipient' };
      if (channel === 'sms' && !input.smsConsent)
        return { channel, status: 'no-consent' };
      return {
        channel,
        status: 'selected',
        ruleKey: selection.ruleKey,
        templateKey: selection.templateKey,
      };
    }
  );
  return {
    outcomes,
    evaluations,
    traceOf: (key) => evaluations.find((e) => e.key === key)?.trace,
  };
};
