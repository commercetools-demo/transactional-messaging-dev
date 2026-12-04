import { parseNotificationRule } from '../src';
import type { NotificationRule } from '../src';
import { cmp, group } from './helpers';

const valid = (): NotificationRule => ({
  schemaVersion: 1,
  name: 'SMS when a mobile number exists',
  enabled: true,
  priority: 10,
  trigger: { resourceTypeId: 'order', messageTypes: ['OrderCreated'] },
  condition: group('root', 'and', [cmp('a', 'recipient.phone', 'isSet')]),
  actions: [{ channel: 'sms', templateKey: 'order-sms' }],
});

const errorsOf = (rule: unknown) => {
  const result = parseNotificationRule(rule);
  return result.ok ? [] : result.errors;
};

describe('parseNotificationRule', () => {
  it('parses a valid rule', () => {
    expect(parseNotificationRule(valid())).toEqual({ ok: true, rule: valid() });
  });
  it('rejects non-objects', () => {
    expect(errorsOf(null)).toHaveLength(1);
    expect(errorsOf('x')).toHaveLength(1);
    expect(errorsOf([])).toHaveLength(1);
  });
  it('rejects a bad header', () => {
    expect(errorsOf({ ...valid(), schemaVersion: 2 })).toContain('schemaVersion must be 1');
    expect(errorsOf({ ...valid(), name: '' })).toHaveLength(1);
    expect(errorsOf({ ...valid(), name: 'x'.repeat(101) })).toHaveLength(1);
    expect(errorsOf({ ...valid(), description: 'x'.repeat(501) })).toHaveLength(1);
    expect(errorsOf({ ...valid(), enabled: 'yes' })).toHaveLength(1);
    expect(errorsOf({ ...valid(), priority: 1.5 })).toHaveLength(1);
    expect(errorsOf({ ...valid(), priority: 10001 })).toHaveLength(1);
  });
  it('rejects unsupported resources and message types of another resource', () => {
    expect(errorsOf({ ...valid(), trigger: { resourceTypeId: 'product', messageTypes: ['ProductPublished'] } })).toHaveLength(1);
    expect(errorsOf({ ...valid(), trigger: { resourceTypeId: 'order', messageTypes: ['CustomerCreated'] } })).toHaveLength(1);
    expect(errorsOf({ ...valid(), trigger: { resourceTypeId: 'order', messageTypes: [] } })).toHaveLength(1);
  });
  it('validates the condition against the trigger fields', () => {
    const rule = { ...valid(), condition: group('root', 'and', [cmp('a', 'change.to', 'equals', 'Shipped')]) };
    expect(errorsOf(rule)).toEqual(['condition a: unknown-field']);
    expect(errorsOf({ ...valid(), condition: { kind: 'nope' } })).toEqual(['condition must be a condition group']);
  });
  it('validates actions', () => {
    expect(errorsOf({ ...valid(), actions: [] })).toHaveLength(1);
    expect(errorsOf({ ...valid(), actions: [{ channel: 'push', templateKey: 'abc' }] })).toHaveLength(1);
    expect(errorsOf({ ...valid(), actions: [{ channel: 'sms', templateKey: 'a b' }] })).toHaveLength(1);
    expect(
      errorsOf({ ...valid(), actions: [{ channel: 'sms', templateKey: 'abc' }, { channel: 'sms', templateKey: 'def' }] })
    ).toEqual(['more than one sms action']);
  });
  it('returns several errors at once', () => {
    expect(errorsOf({ ...valid(), name: '', priority: -1, actions: [] }).length).toBe(3);
  });
});
