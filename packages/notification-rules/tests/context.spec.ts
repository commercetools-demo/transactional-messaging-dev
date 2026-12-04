import type { Customer, Message, Order } from '@commercetools/platform-sdk';
import { buildRuleContext } from '../src';

const message = (extra: Record<string, unknown>): Message =>
  ({ type: 'OrderCreated', resource: { typeId: 'order', id: 'o1' }, ...extra }) as unknown as Message;

const order = {
  orderNumber: '1001',
  orderState: 'Open',
  shipmentState: 'Pending',
  state: { typeId: 'state', id: 'state-1' },
  totalPrice: { centAmount: 4990, currencyCode: 'EUR' },
  country: 'DE',
  store: { key: 'de-store' },
  origin: 'Customer',
  locale: 'de-DE',
  shippingAddress: { country: 'DE' },
  billingAddress: { country: 'AT' },
  lineItems: [{ variant: { sku: 'A' } }, { variant: {} }],
  custom: { fields: { vip: true } },
} as unknown as Order;

describe('buildRuleContext', () => {
  it('flattens an order and marks guests', () => {
    const context = buildRuleContext({
      message: message({}),
      order,
      recipients: { phone: '+4915', email: '' },
      smsConsent: true,
      stateKeys: { 'state-1': 'picking' },
    });
    expect(context.recipient).toEqual({ email: undefined, phone: '+4915', smsConsent: true });
    expect(context.order).toMatchObject({
      isGuest: true,
      stateKey: 'picking',
      totalCentAmount: 4990,
      storeKey: 'de-store',
      billingCountry: 'AT',
      lineItemCount: 2,
      skus: ['A'],
      custom: { vip: true },
    });
    expect(context.change).toBeUndefined();
  });

  it('adds before and after values for state messages', () => {
    const ctx = (extra: Record<string, unknown>, stateKeys = {}) =>
      buildRuleContext({ message: message(extra), recipients: {}, smsConsent: true, stateKeys }).change;
    expect(ctx({ type: 'OrderStateChanged', oldOrderState: 'Open', orderState: 'Confirmed' })).toEqual({ from: 'Open', to: 'Confirmed' });
    expect(ctx({ type: 'OrderShipmentStateChanged', oldShipmentState: 'Pending', shipmentState: 'Shipped' })).toEqual({ from: 'Pending', to: 'Shipped' });
    expect(ctx({ type: 'OrderPaymentStateChanged', oldPaymentState: 'Pending', paymentState: 'Failed' })).toEqual({ from: 'Pending', to: 'Failed' });
    expect(
      ctx({ type: 'OrderStateTransition', oldState: { id: 's1' }, state: { id: 's2' } }, { s1: 'picking', s2: 'shipped' })
    ).toEqual({ from: 'picking', to: 'shipped' });
    expect(ctx({ type: 'OrderStateTransition', oldState: { id: 'x' }, state: { id: 's2' } }, { s2: 'shipped' })).toEqual({
      from: undefined,
      to: 'shipped',
    });
  });

  it('flattens a customer', () => {
    const customer = { isEmailVerified: true, locale: 'en', stores: [{ key: 's1' }], custom: { fields: { tier: 'gold' } } } as unknown as Customer;
    const context = buildRuleContext({ message: message({ type: 'CustomerCreated', resource: { typeId: 'customer', id: 'c1' } }), customer, recipients: {}, smsConsent: false });
    expect(context.message).toEqual({ type: 'CustomerCreated', resourceTypeId: 'customer' });
    expect(context.customer).toEqual({ isEmailVerified: true, locale: 'en', storeKeys: ['s1'], custom: { tier: 'gold' } });
  });
});
