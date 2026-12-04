import { CUSTOM_FIELD_PATH, FIELDS, fieldsFor, readPath } from '../src';
import { sampleContext } from './helpers';

describe('field catalog', () => {
  it('can read every field from a filled context', () => {
    const context = sampleContext();
    for (const field of FIELDS) {
      expect({ path: field.path, value: readPath(context, field.path) }).not.toEqual({ path: field.path, value: undefined });
    }
  });

  it('gives enum fields values or a source', () => {
    for (const field of FIELDS.filter((f) => f.type === 'enum')) {
      expect(Boolean(field.enumValues?.length) || Boolean(field.enumSource)).toBe(true);
    }
  });

  it('offers change fields only for a single matching message type', () => {
    const paths = (types: string[]) =>
      fieldsFor({ resourceTypeId: 'order', messageTypes: types }).map((f) => f.path);
    expect(paths(['OrderStateChanged'])).toContain('change.to');
    expect(paths(['OrderCreated'])).not.toContain('change.to');
    expect(paths(['OrderStateChanged', 'OrderCreated'])).not.toContain('change.to');
    expect(paths(['OrderShipmentStateChanged'])).toContain('change.from');
  });

  it('picks the enum values that match the message', () => {
    const to = fieldsFor({ resourceTypeId: 'order', messageTypes: ['OrderPaymentStateChanged'] }).find((f) => f.path === 'change.to');
    expect(to?.enumValues).toContain('BalanceDue');
    const transition = fieldsFor({ resourceTypeId: 'order', messageTypes: ['OrderStateTransition'] }).find((f) => f.path === 'change.to');
    expect(transition?.enumSource).toBe('orderStates');
  });

  it('hides order fields from customer triggers', () => {
    const paths = fieldsFor({ resourceTypeId: 'customer', messageTypes: ['CustomerCreated'] }).map((f) => f.path);
    expect(paths).toContain('customer.isEmailVerified');
    expect(paths).not.toContain('order.orderState');
  });

  it('accepts only well-formed custom field paths', () => {
    expect(CUSTOM_FIELD_PATH.test('order.custom.vip')).toBe(true);
    expect(CUSTOM_FIELD_PATH.test('customer.custom.tier-1')).toBe(true);
    expect(CUSTOM_FIELD_PATH.test('order.custom.__proto__.x')).toBe(false);
    expect(CUSTOM_FIELD_PATH.test('order.orderState')).toBe(false);
  });
});
