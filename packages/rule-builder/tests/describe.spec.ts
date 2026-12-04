import type { Comparison, ConditionGroup, FieldDefinition } from '../src/engine';
import { describeCondition } from '../src/describe';
import { formatCents, parseCents } from '../src/cents';

const FIELDS = [
  { path: 'recipient.phone', type: 'string', label: 'Phone', group: 'Recipient', resourceTypes: ['order'] },
  { path: 'order.country', type: 'string', label: 'Shipping country', group: 'Order', resourceTypes: ['order'] },
  { path: 'order.total', type: 'number', label: 'Order total', group: 'Order', resourceTypes: ['order'], unit: 'cents' },
] as FieldDefinition[];
const cmp = (id: string, field: string, operator: Comparison['operator'], value?: Comparison['value']): Comparison => ({
  kind: 'comparison',
  id,
  field,
  operator,
  ...(value === undefined ? {} : { value }),
});
const group = (conditions: ConditionGroup['conditions'], extra: Partial<ConditionGroup> = {}): ConditionGroup => ({
  kind: 'group',
  id: 'g',
  combinator: 'and',
  conditions,
  ...extra,
});

describe('describeCondition', () => {
  it('describes an empty group as always', () => {
    expect(describeCondition(group([]), FIELDS)).toBe('Always (no conditions)');
  });
  it('describes simple and nested conditions with list values and cents', () => {
    const tree = group([
      cmp('1', 'recipient.phone', 'isSet'),
      group([cmp('2', 'order.country', 'in', ['DE', 'AT']), cmp('3', 'order.total', 'greaterThanOrEqual', 10000)], { combinator: 'or' }),
    ]);
    expect(describeCondition(tree, FIELDS)).toBe(
      'Phone is set and (Shipping country is one of DE or AT or Order total is at least 100.00)'
    );
  });
  it('describes a negated group and unknown fields by path', () => {
    expect(describeCondition(group([cmp('1', 'order.custom.x', 'equals', 'y')], { negate: true }), FIELDS)).toBe(
      'not (order.custom.x is y)'
    );
  });
  it('uses translated labels', () => {
    expect(describeCondition(group([cmp('1', 'recipient.phone', 'isSet')]), FIELDS, { operators: { isSet: 'ist gesetzt' } as never })).toBe(
      'Phone ist gesetzt'
    );
  });
});

describe('cents', () => {
  it('parses decimals to integer cents', () => {
    expect(parseCents('100.5')).toBe(10050);
    expect(parseCents('100')).toBe(10000);
    expect(parseCents('0,99')).toBe(99);
    expect(parseCents('1.234')).toBeUndefined();
    expect(parseCents('abc')).toBeUndefined();
  });
  it('formats cents', () => {
    expect(formatCents(10050)).toBe('100.50');
  });
});
