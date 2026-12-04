import { LIMITS, fieldsFor, validateCondition } from '../src';
import { cmp, group } from './helpers';

const fields = fieldsFor({ resourceTypeId: 'order', messageTypes: ['OrderStateChanged'] });
const check = (...conditions: Parameters<typeof group>[2]) => validateCondition(group('root', 'and', conditions), fields);

describe('validateCondition', () => {
  it('accepts a valid tree', () => {
    expect(
      check(
        cmp('a', 'order.orderState', 'equals', 'Open'),
        group('g', 'or', [cmp('b', 'order.totalCentAmount', 'greaterThan', 100), cmp('c', 'recipient.phone', 'isSet')]),
        cmp('d', 'order.custom.vip', 'isTrue', undefined, { fieldType: 'boolean' })
      )
    ).toEqual([]);
  });

  it('reports unknown fields, including a custom field without a type', () => {
    expect(check(cmp('a', 'order.nope', 'isSet'))).toEqual([{ id: 'a', code: 'unknown-field' }]);
    expect(check(cmp('a', 'order.custom.vip', 'isTrue'))).toEqual([{ id: 'a', code: 'unknown-field' }]);
    expect(check(cmp('a', 'customer.isEmailVerified', 'isTrue'))).toEqual([{ id: 'a', code: 'unknown-field' }]);
  });

  it('reports an operator the type does not allow', () => {
    expect(check(cmp('a', 'order.totalCentAmount', 'contains', '5'))).toEqual([{ id: 'a', code: 'operator-not-allowed' }]);
  });

  it('reports a missing value', () => {
    expect(check(cmp('a', 'order.orderState', 'equals'))).toEqual([{ id: 'a', code: 'value-missing' }]);
    expect(check(cmp('a', 'order.orderState', 'in', []))).toEqual([{ id: 'a', code: 'value-missing' }]);
  });

  it('reports a value of the wrong kind', () => {
    expect(check(cmp('a', 'order.orderState', 'isSet', 'x'))).toEqual([{ id: 'a', code: 'value-not-allowed' }]);
    expect(check(cmp('a', 'order.orderState', 'equals', 'Nonsense'))).toEqual([{ id: 'a', code: 'value-not-allowed' }]);
    expect(check(cmp('a', 'order.totalCentAmount', 'equals', Infinity))).toEqual([{ id: 'a', code: 'value-not-allowed' }]);
    expect(check(cmp('a', 'order.currencyCode', 'in', 'EUR' as unknown as string[]))).toEqual([{ id: 'a', code: 'value-not-allowed' }]);
  });

  it('checks the enum values of the change fields', () => {
    expect(check(cmp('a', 'change.to', 'equals', 'Confirmed'))).toEqual([]);
    expect(check(cmp('a', 'change.to', 'equals', 'Shipped'))).toEqual([{ id: 'a', code: 'value-not-allowed' }]);
  });

  it('enforces the limits', () => {
    const deep = group('g1', 'and', [group('g2', 'and', [group('g3', 'and', [group('g4', 'and', [])])])]);
    expect(validateCondition(deep, fields)).toEqual([{ id: 'g4', code: 'too-deep' }]);
    const many = group(
      'root',
      'and',
      Array.from({ length: LIMITS.maxComparisons + 1 }, (_, i) => cmp(`c${i}`, 'recipient.email', 'isSet'))
    );
    expect(validateCondition(many, fields)).toEqual([{ id: 'root', code: 'too-many' }]);
    expect(check(cmp('a', 'order.currencyCode', 'equals', 'x'.repeat(LIMITS.maxStringLength + 1)))).toEqual([
      { id: 'a', code: 'too-long' },
    ]);
    expect(check(cmp('a', 'order.currencyCode', 'in', Array(LIMITS.maxListLength + 1).fill('x')))).toEqual([
      { id: 'a', code: 'too-long' },
    ]);
  });
});
