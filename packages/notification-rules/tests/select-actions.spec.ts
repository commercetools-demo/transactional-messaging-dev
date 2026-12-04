import { selectActions } from '../src';
import type { NotificationRule, StoredRule } from '../src';
import { cmp, group, sampleContext } from './helpers';

const rule = (overrides: Partial<NotificationRule> = {}): NotificationRule => ({
  schemaVersion: 1,
  name: 'rule',
  enabled: true,
  priority: 10,
  trigger: { resourceTypeId: 'order', messageTypes: ['OrderCreated'] },
  condition: group('root', 'and', []),
  actions: [{ channel: 'email', templateKey: 'email-a' }],
  ...overrides,
});
const stored = (key: string, overrides?: Partial<NotificationRule>): StoredRule => ({ key, rule: rule(overrides) });

describe('selectActions', () => {
  const context = sampleContext();

  it('selects nothing without rules', () => {
    expect(selectActions([], context)).toEqual({ selections: [], evaluations: [] });
  });

  it('orders by priority, then key, and takes the first match per channel', () => {
    const { selections } = selectActions(
      [
        stored('b', { actions: [{ channel: 'email', templateKey: 'email-b' }] }),
        stored('a', { actions: [{ channel: 'email', templateKey: 'email-a' }] }),
        stored('c', { priority: 1, actions: [{ channel: 'email', templateKey: 'email-c' }] }),
      ],
      context
    );
    expect(selections).toEqual([{ channel: 'email', ruleKey: 'c', templateKey: 'email-c' }]);
    expect(
      selectActions([stored('b'), stored('a', { actions: [{ channel: 'email', templateKey: 'email-a2' }] })], context).selections[0].ruleKey
    ).toBe('a');
  });

  it('fills both channels from different rules, and from one rule with two actions', () => {
    const both = selectActions(
      [
        stored('a', { priority: 1, actions: [{ channel: 'sms', templateKey: 'sms-a' }] }),
        stored('b', { priority: 2 }),
      ],
      context
    );
    expect(both.selections).toEqual([
      { channel: 'sms', ruleKey: 'a', templateKey: 'sms-a' },
      { channel: 'email', ruleKey: 'b', templateKey: 'email-a' },
    ]);
    const one = selectActions(
      [stored('a', { actions: [{ channel: 'email', templateKey: 'e' }, { channel: 'sms', templateKey: 's' }] })],
      context
    );
    expect(one.selections).toHaveLength(2);
  });

  it('lets a later rule fill the channel an earlier rule left open', () => {
    const { selections } = selectActions(
      [
        stored('a', { priority: 1, actions: [{ channel: 'sms', templateKey: 'sms-a' }] }),
        stored('b', { priority: 2, actions: [{ channel: 'sms', templateKey: 'sms-b' }, { channel: 'email', templateKey: 'email-b' }] }),
      ],
      context
    );
    expect(selections).toEqual([
      { channel: 'sms', ruleKey: 'a', templateKey: 'sms-a' },
      { channel: 'email', ruleKey: 'b', templateKey: 'email-b' },
    ]);
  });

  it('reports disabled, not-triggered and not-matched rules without selecting them', () => {
    const { selections, evaluations } = selectActions(
      [
        stored('a', { enabled: false }),
        stored('b', { trigger: { resourceTypeId: 'order', messageTypes: ['OrderStateChanged'] } }),
        stored('c', { condition: group('root', 'and', [cmp('x', 'recipient.smsConsent', 'isFalse')]) }),
        stored('d'),
      ],
      context
    );
    expect(selections.map((s) => s.ruleKey)).toEqual(['d']);
    expect(evaluations.map((e) => [e.key, e.result])).toEqual([
      ['a', 'disabled'],
      ['b', 'not-triggered'],
      ['c', 'not-matched'],
      ['d', 'matched'],
    ]);
    expect(evaluations[2].trace).toEqual([{ id: 'x', matched: false }]);
  });

  it('keeps evaluating after both channels are taken', () => {
    const { evaluations } = selectActions(
      [
        stored('a', { priority: 1, actions: [{ channel: 'email', templateKey: 'e' }, { channel: 'sms', templateKey: 's' }] }),
        stored('b', { priority: 2 }),
      ],
      context
    );
    expect(evaluations.map((e) => e.result)).toEqual(['matched', 'matched']);
  });
});
