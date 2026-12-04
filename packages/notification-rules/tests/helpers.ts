import type { RuleContext } from '../src';
import type { Comparison, ConditionGroup, Operator } from '../src';

export const sampleContext = (overrides: Partial<RuleContext> = {}): RuleContext => ({
  message: { type: 'OrderCreated', resourceTypeId: 'order' },
  recipient: { email: 'jane@example.com', phone: '+491761234567', smsConsent: true },
  change: { from: 'Pending', to: 'Shipped' },
  order: {
    orderNumber: '1001',
    orderState: 'Open',
    shipmentState: 'Pending',
    paymentState: 'Paid',
    stateKey: 'picking',
    totalCentAmount: 50000,
    currencyCode: 'EUR',
    country: 'DE',
    storeKey: 'de-store',
    origin: 'Customer',
    isGuest: false,
    locale: 'de-DE',
    shippingCountry: 'DE',
    billingCountry: 'DE',
    lineItemCount: 2,
    skus: ['A-1', 'B-2'],
    custom: { vip: true, tier: 'gold' },
  },
  customer: { isEmailVerified: true, locale: 'de-DE', storeKeys: ['de-store'], custom: {} },
  ...overrides,
});

export const cmp = (id: string, field: string, operator: Operator, value?: Comparison['value'], extra: Partial<Comparison> = {}): Comparison => ({
  kind: 'comparison',
  id,
  field,
  operator,
  ...(value !== undefined ? { value } : {}),
  ...extra,
});

export const group = (
  id: string,
  combinator: 'and' | 'or',
  conditions: ConditionGroup['conditions'],
  negate?: boolean
): ConditionGroup => ({ kind: 'group', id, combinator, conditions, ...(negate ? { negate } : {}) });
