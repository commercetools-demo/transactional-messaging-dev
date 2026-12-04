import { evaluateCondition } from '../src';
import type { ConditionGroup, Operator } from '../src';
import { cmp, group, sampleContext } from './helpers';

const matches = (field: string, operator: Operator, value?: string | number | string[], context = sampleContext()) =>
  evaluateCondition(group('root', 'and', [cmp('c', field, operator, value)]), context).matched;

const missing = sampleContext({ recipient: { smsConsent: false }, order: undefined, change: undefined });

describe('evaluateCondition: operators', () => {
  it('isSet / isNotSet', () => {
    expect(matches('recipient.phone', 'isSet')).toBe(true);
    expect(matches('recipient.phone', 'isNotSet')).toBe(false);
    expect(matches('recipient.phone', 'isSet', undefined, missing)).toBe(false);
    expect(matches('recipient.phone', 'isNotSet', undefined, missing)).toBe(true);
  });
  it('equals / notEquals, with a missing field', () => {
    expect(matches('order.orderState', 'equals', 'Open')).toBe(true);
    expect(matches('order.orderState', 'equals', 'open')).toBe(false);
    expect(matches('order.orderState', 'equals', 'Open', missing)).toBe(false);
    expect(matches('order.orderState', 'notEquals', 'Open')).toBe(false);
    expect(matches('order.orderState', 'notEquals', 'Open', missing)).toBe(true);
  });
  it('in / notIn, with a missing field', () => {
    expect(matches('order.country', 'in', ['DE', 'AT'])).toBe(true);
    expect(matches('order.country', 'in', ['FR'])).toBe(false);
    expect(matches('order.country', 'in', ['DE'], missing)).toBe(false);
    expect(matches('order.country', 'notIn', ['FR'])).toBe(true);
    expect(matches('order.country', 'notIn', ['DE'])).toBe(false);
    expect(matches('order.country', 'notIn', ['DE'], missing)).toBe(true);
  });
  it('contains / startsWith', () => {
    expect(matches('recipient.email', 'contains', '@example')).toBe(true);
    expect(matches('recipient.email', 'startsWith', 'jane')).toBe(true);
    expect(matches('recipient.email', 'startsWith', 'bob')).toBe(false);
    expect(matches('recipient.email', 'contains', 'x', missing)).toBe(false);
    expect(matches('recipient.email', 'startsWith', 'x', missing)).toBe(false);
  });
  it('numeric comparisons', () => {
    expect(matches('order.totalCentAmount', 'greaterThan', 49999)).toBe(true);
    expect(matches('order.totalCentAmount', 'greaterThan', 50000)).toBe(false);
    expect(matches('order.totalCentAmount', 'greaterThanOrEqual', 50000)).toBe(true);
    expect(matches('order.totalCentAmount', 'lessThan', 50001)).toBe(true);
    expect(matches('order.totalCentAmount', 'lessThanOrEqual', 49999)).toBe(false);
    expect(matches('order.totalCentAmount', 'equals', 50000)).toBe(true);
    expect(matches('order.totalCentAmount', 'greaterThan', 1, missing)).toBe(false);
    expect(matches('order.orderState', 'greaterThan', 1)).toBe(false);
  });
  it('isTrue / isFalse', () => {
    expect(matches('recipient.smsConsent', 'isTrue')).toBe(true);
    expect(matches('recipient.smsConsent', 'isFalse')).toBe(false);
    expect(matches('recipient.smsConsent', 'isFalse', undefined, missing)).toBe(true);
    expect(matches('order.isGuest', 'isTrue', undefined, missing)).toBe(false);
    expect(matches('order.isGuest', 'isFalse', undefined, missing)).toBe(false);
  });
  it('list operators', () => {
    expect(matches('order.skus', 'containsAny', ['B-2', 'Z'])).toBe(true);
    expect(matches('order.skus', 'containsAny', ['Z'])).toBe(false);
    expect(matches('order.skus', 'containsAll', ['A-1', 'B-2'])).toBe(true);
    expect(matches('order.skus', 'containsAll', ['A-1', 'Z'])).toBe(false);
    expect(matches('order.skus', 'containsNone', ['Z'])).toBe(true);
    expect(matches('order.skus', 'containsNone', ['A-1'])).toBe(false);
    expect(matches('order.skus', 'isEmpty')).toBe(false);
    expect(matches('order.skus', 'isNotEmpty')).toBe(true);
    expect(matches('order.skus', 'containsAny', ['A-1'], missing)).toBe(false);
    expect(matches('order.skus', 'containsAll', ['A-1'], missing)).toBe(false);
    expect(matches('order.skus', 'containsNone', ['A-1'], missing)).toBe(true);
    expect(matches('order.skus', 'isEmpty', undefined, missing)).toBe(true);
    expect(matches('order.skus', 'isNotEmpty', undefined, missing)).toBe(false);
  });
  it('reads custom fields', () => {
    expect(matches('order.custom.tier', 'equals', 'gold')).toBe(true);
    expect(matches('order.custom.vip', 'isTrue')).toBe(true);
    expect(matches('order.custom.absent', 'isNotSet')).toBe(true);
  });
});

describe('evaluateCondition: groups', () => {
  const t = cmp('t', 'recipient.smsConsent', 'isTrue');
  const f = cmp('f', 'recipient.smsConsent', 'isFalse');
  const run = (g: ConditionGroup) => evaluateCondition(g, sampleContext());

  it('and / or, including the empty group', () => {
    expect(run(group('g', 'and', [t, t])).matched).toBe(true);
    expect(run(group('g', 'and', [t, f])).matched).toBe(false);
    expect(run(group('g', 'or', [t, f])).matched).toBe(true);
    expect(run(group('g', 'or', [f, f])).matched).toBe(false);
    expect(run(group('g', 'and', [])).matched).toBe(true);
    expect(run(group('g', 'or', [])).matched).toBe(false);
  });
  it('negates a group and nests groups', () => {
    expect(run(group('g', 'and', [t], true)).matched).toBe(false);
    expect(run(group('g', 'or', [f, f], true)).matched).toBe(true);
    expect(run(group('g', 'and', [t, group('n', 'or', [f, t])])).matched).toBe(true);
  });
  it('traces every comparison without short-circuiting', () => {
    const result = run(group('g', 'and', [f, t, group('n', 'or', [t, f])]));
    expect(result.trace).toEqual([
      { id: 'f', matched: false },
      { id: 't', matched: true },
      { id: 't', matched: true },
      { id: 'f', matched: false },
    ]);
  });
  it('never throws on a malformed tree', () => {
    expect(evaluateCondition({ kind: 'group' } as unknown as ConditionGroup, sampleContext())).toEqual({
      matched: false,
      trace: [],
    });
    expect(matches('order.orderState', 'bogus' as Operator, 'x')).toBe(false);
  });
});
