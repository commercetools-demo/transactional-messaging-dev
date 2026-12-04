// Source: packages/notification-rules. Copied into the apps by tools/sync-shared.mjs.
import type { SupportedResourceType } from './message-types';

export type FieldType = 'string' | 'number' | 'boolean' | 'enum' | 'stringList';

export type FieldDefinition = {
  /** Dot path into RuleContext, for example 'order.shippingCountry'. */
  path: string;
  type: FieldType;
  /** English label; the Merchant Center translates by path. */
  label: string;
  /** Group heading in the field picker. */
  group: 'Message' | 'Recipient' | 'Change' | 'Order' | 'Customer' | 'Custom fields';
  /** Resource types the field exists for. */
  resourceTypes: readonly SupportedResourceType[];
  /** If set, the field exists only for these message types (the `change.*` fields). */
  messageTypes?: readonly string[];
  /** Fixed values for 'enum'. */
  enumValues?: readonly string[];
  /** Values the Merchant Center loads at runtime, for example the Project's order States. */
  enumSource?: 'orderStates';
  /** For amounts in cents: the builder shows and accepts decimal amounts. */
  unit?: 'cents';
};

// Values: https://docs.commercetools.com/api/projects/orders
export const ORDER_STATES = ['Open', 'Confirmed', 'Complete', 'Cancelled'] as const;
export const SHIPMENT_STATES = [
  'Shipped',
  'Delivered',
  'Ready',
  'Pending',
  'Delayed',
  'Partial',
  'Backorder',
  'Canceled',
] as const;
export const PAYMENT_STATES = ['BalanceDue', 'Failed', 'Pending', 'CreditOwed', 'Paid'] as const;
export const ORDER_ORIGINS = ['Customer', 'Merchant', 'Quote'] as const;

const ORDER: readonly SupportedResourceType[] = ['order'];
const CUSTOMER: readonly SupportedResourceType[] = ['customer', 'customer-password-token'];
const ALL: readonly SupportedResourceType[] = ['order', 'customer', 'customer-password-token'];

const change = (
  messageType: string,
  label: string,
  extra: Pick<FieldDefinition, 'enumValues' | 'enumSource'>
): FieldDefinition[] =>
  (['from', 'to'] as const).map((side) => ({
    path: `change.${side}`,
    type: 'enum' as const,
    label: `${side === 'from' ? 'Previous' : 'New'} ${label}`,
    group: 'Change' as const,
    resourceTypes: ORDER,
    messageTypes: [messageType],
    ...extra,
  }));

export const FIELDS: readonly FieldDefinition[] = [
  { path: 'message.type', type: 'string', label: 'Message type', group: 'Message', resourceTypes: ALL },
  { path: 'recipient.email', type: 'string', label: 'Email address', group: 'Recipient', resourceTypes: ALL },
  { path: 'recipient.phone', type: 'string', label: 'Mobile number', group: 'Recipient', resourceTypes: ALL },
  { path: 'recipient.smsConsent', type: 'boolean', label: 'Has SMS consent', group: 'Recipient', resourceTypes: ALL },
  ...change('OrderStateChanged', 'order state', { enumValues: ORDER_STATES }),
  ...change('OrderStateTransition', 'order workflow state', { enumSource: 'orderStates' }),
  ...change('OrderShipmentStateChanged', 'shipment state', { enumValues: SHIPMENT_STATES }),
  ...change('OrderPaymentStateChanged', 'payment state', { enumValues: PAYMENT_STATES }),
  { path: 'order.orderNumber', type: 'string', label: 'Order number', group: 'Order', resourceTypes: ORDER },
  { path: 'order.orderState', type: 'enum', label: 'Order state', group: 'Order', resourceTypes: ORDER, enumValues: ORDER_STATES },
  { path: 'order.shipmentState', type: 'enum', label: 'Shipment state', group: 'Order', resourceTypes: ORDER, enumValues: SHIPMENT_STATES },
  { path: 'order.paymentState', type: 'enum', label: 'Payment state', group: 'Order', resourceTypes: ORDER, enumValues: PAYMENT_STATES },
  { path: 'order.stateKey', type: 'enum', label: 'Order workflow state', group: 'Order', resourceTypes: ORDER, enumSource: 'orderStates' },
  { path: 'order.totalCentAmount', type: 'number', label: 'Order total', group: 'Order', resourceTypes: ORDER, unit: 'cents' },
  { path: 'order.currencyCode', type: 'string', label: 'Currency', group: 'Order', resourceTypes: ORDER },
  { path: 'order.country', type: 'string', label: 'Order country', group: 'Order', resourceTypes: ORDER },
  { path: 'order.storeKey', type: 'string', label: 'Store key', group: 'Order', resourceTypes: ORDER },
  { path: 'order.origin', type: 'enum', label: 'Origin', group: 'Order', resourceTypes: ORDER, enumValues: ORDER_ORIGINS },
  { path: 'order.isGuest', type: 'boolean', label: 'Is a guest order', group: 'Order', resourceTypes: ORDER },
  { path: 'order.locale', type: 'string', label: 'Order locale', group: 'Order', resourceTypes: ORDER },
  { path: 'order.shippingCountry', type: 'string', label: 'Shipping country', group: 'Order', resourceTypes: ORDER },
  { path: 'order.billingCountry', type: 'string', label: 'Billing country', group: 'Order', resourceTypes: ORDER },
  { path: 'order.lineItemCount', type: 'number', label: 'Number of line items', group: 'Order', resourceTypes: ORDER },
  { path: 'order.skus', type: 'stringList', label: 'SKUs', group: 'Order', resourceTypes: ORDER },
  { path: 'customer.isEmailVerified', type: 'boolean', label: 'Email is verified', group: 'Customer', resourceTypes: CUSTOMER },
  { path: 'customer.locale', type: 'string', label: 'Customer locale', group: 'Customer', resourceTypes: CUSTOMER },
  { path: 'customer.storeKeys', type: 'stringList', label: 'Store keys', group: 'Customer', resourceTypes: CUSTOMER },
];

/**
 * The fields a condition can use for a trigger: those that exist for the trigger's resource and, when a field is
 * tied to message types, for every message type of the trigger.
 */
export const fieldsFor = (trigger: {
  resourceTypeId: SupportedResourceType;
  messageTypes: readonly string[];
}): FieldDefinition[] =>
  FIELDS.filter(
    (field) =>
      field.resourceTypes.includes(trigger.resourceTypeId) &&
      (!field.messageTypes ||
        (trigger.messageTypes.length > 0 &&
          trigger.messageTypes.every((messageType) => field.messageTypes!.includes(messageType))))
  );

/** Custom Fields are open-ended: 'order.custom.<name>' or 'customer.custom.<name>', typed by the author. */
export const CUSTOM_FIELD_PATH = /^(order|customer)\.custom\.[A-Za-z0-9_-]{1,64}$/;
