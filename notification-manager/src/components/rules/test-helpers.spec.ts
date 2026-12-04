import {
  emptyCondition,
  type NotificationRule,
  type StoredRule,
} from '../../shared/rules-engine';
import { runTest, type TestInput } from './test-helpers';

const rule = (extra: Partial<NotificationRule>): NotificationRule => ({
  schemaVersion: 1,
  name: 'r',
  enabled: true,
  priority: 10,
  trigger: { resourceTypeId: 'order', messageTypes: ['OrderCreated'] },
  condition: emptyCondition('root'),
  actions: [{ channel: 'email', templateKey: 'email-tpl' }],
  ...extra,
});
const input = (extra: Partial<TestInput> = {}): TestInput => ({
  messageType: 'OrderCreated',
  resourceTypeId: 'order',
  hasEmail: true,
  hasPhone: true,
  smsConsent: true,
  ...extra,
});
const phoneSet = {
  ...emptyCondition('root'),
  conditions: [
    {
      kind: 'comparison' as const,
      id: 'c1',
      field: 'recipient.phone',
      operator: 'isSet' as const,
    },
  ],
};
const smsRule: StoredRule = {
  key: 'sms',
  rule: rule({
    condition: phoneSet,
    actions: [{ channel: 'sms', templateKey: 'sms-tpl' }],
  }),
};

describe('runTest', () => {
  it('selects the SMS template for a message with a mobile number and consent, and nothing for email', () => {
    const result = runTest([smsRule], input());
    expect(result.outcomes).toEqual([
      { channel: 'email', status: 'no-rule' },
      {
        channel: 'sms',
        status: 'selected',
        ruleKey: 'sms',
        templateKey: 'sms-tpl',
      },
    ]);
    expect(result.traceOf('sms')).toEqual([{ id: 'c1', matched: true }]);
  });

  it('does not match the rule without a mobile number', () => {
    const result = runTest([smsRule], input({ hasPhone: false }));
    expect(result.outcomes[1]).toEqual({ channel: 'sms', status: 'no-rule' });
    expect(result.evaluations[0].result).toBe('not-matched');
  });

  it('skips SMS without consent and email without an address', () => {
    const both: StoredRule = {
      key: 'both',
      rule: rule({
        actions: [
          { channel: 'email', templateKey: 'e' },
          { channel: 'sms', templateKey: 's' },
        ],
      }),
    };
    const result = runTest(
      [both],
      input({ hasEmail: false, smsConsent: false })
    );
    expect(result.outcomes).toEqual([
      { channel: 'email', status: 'no-recipient' },
      { channel: 'sms', status: 'no-consent' },
    ]);
    expect(runTest([both], input({ hasPhone: false })).outcomes[1]).toEqual({
      channel: 'sms',
      status: 'no-recipient',
    });
  });

  it('matches a state transition by state keys', () => {
    const transition: StoredRule = {
      key: 't',
      rule: rule({
        trigger: {
          resourceTypeId: 'order',
          messageTypes: ['OrderStateTransition'],
        },
        condition: {
          ...emptyCondition('root'),
          conditions: [
            {
              kind: 'comparison',
              id: 'a',
              field: 'change.from',
              operator: 'equals',
              value: 'picking',
            },
            {
              kind: 'comparison',
              id: 'b',
              field: 'change.to',
              operator: 'equals',
              value: 'shipped',
            },
          ],
        },
      }),
    };
    const hit = runTest(
      [transition],
      input({
        messageType: 'OrderStateTransition',
        from: 'picking',
        to: 'shipped',
      })
    );
    expect(hit.outcomes[0]).toMatchObject({
      status: 'selected',
      templateKey: 'email-tpl',
    });
    const miss = runTest(
      [transition],
      input({
        messageType: 'OrderStateTransition',
        from: 'shipped',
        to: 'picking',
      })
    );
    expect(miss.outcomes[0]).toEqual({ channel: 'email', status: 'no-rule' });
  });

  it('reports rules that are not triggered', () => {
    const result = runTest(
      [
        {
          key: 'x',
          rule: rule({
            trigger: {
              resourceTypeId: 'order',
              messageTypes: ['OrderImported'],
            },
          }),
        },
      ],
      input()
    );
    expect(result.evaluations).toEqual([{ key: 'x', result: 'not-triggered' }]);
  });
});
