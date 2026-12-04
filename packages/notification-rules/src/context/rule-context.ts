// Source: packages/notification-rules. Copied into the apps by tools/sync-shared.mjs.
import type { Customer, Message, Order } from '@commercetools/platform-sdk';

export type RuleContext = {
  message: { type: string; resourceTypeId: string };
  /** The resolved recipients: what the channels would actually send to. */
  recipient: {
    /** Order email, else customer email. Absent when empty. */
    email?: string;
    /** E.164 number from resolveRecipientPhone. Absent when no address has a valid number. */
    phone?: string;
    /** Result of hasSmsConsent: true when no consent field is configured. */
    smsConsent: boolean;
  };
  /** Before and after values of the state the message reports. Present only for the message types below. */
  change?: { from?: string; to?: string };
  order?: {
    orderNumber?: string;
    orderState: string;
    shipmentState?: string;
    paymentState?: string;
    /** Key of the custom workflow State (Order.state), when it has one. */
    stateKey?: string;
    totalCentAmount: number;
    currencyCode: string;
    country?: string;
    storeKey?: string;
    origin: string;
    isGuest: boolean;
    locale?: string;
    shippingCountry?: string;
    billingCountry?: string;
    lineItemCount: number;
    skus: string[];
    /** Order Custom Fields, by name. */
    custom: Record<string, unknown>;
  };
  customer?: {
    isEmailVerified: boolean;
    locale?: string;
    storeKeys: string[];
    custom: Record<string, unknown>;
  };
};

export type RuleContextInput = {
  message: Message;
  order?: Order;
  customer?: Customer;
  recipients: { email?: string; phone?: string };
  smsConsent: boolean;
  /** State id → key, for OrderStateTransition and Order.state. Missing ids are left undefined. */
  stateKeys?: Readonly<Record<string, string>>;
};

type LooseMessage = {
  type: string;
  orderState?: string;
  oldOrderState?: string;
  shipmentState?: string;
  oldShipmentState?: string;
  paymentState?: string;
  oldPaymentState?: string;
  state?: { id?: string };
  oldState?: { id?: string };
};

const nonEmpty = (value: string | undefined): string | undefined => (value ? value : undefined);

// Enum values: https://docs.commercetools.com/api/projects/orders (orderState, shipmentState, paymentState).
const changeOf = (
  message: LooseMessage,
  stateKeys: Readonly<Record<string, string>>
): RuleContext['change'] | undefined => {
  switch (message.type) {
    case 'OrderStateChanged':
      return { from: message.oldOrderState, to: message.orderState };
    case 'OrderStateTransition':
      return {
        from: message.oldState?.id ? stateKeys[message.oldState.id] : undefined,
        to: message.state?.id ? stateKeys[message.state.id] : undefined,
      };
    case 'OrderShipmentStateChanged':
      return { from: message.oldShipmentState, to: message.shipmentState };
    case 'OrderPaymentStateChanged':
      return { from: message.oldPaymentState, to: message.paymentState };
    default:
      return undefined;
  }
};

export const buildRuleContext = (input: RuleContextInput): RuleContext => {
  const { order, customer } = input;
  const stateKeys = input.stateKeys ?? {};
  const message = input.message as unknown as LooseMessage;
  const context: RuleContext = {
    message: { type: message.type, resourceTypeId: input.message.resource.typeId },
    recipient: {
      email: nonEmpty(input.recipients.email),
      phone: nonEmpty(input.recipients.phone),
      smsConsent: input.smsConsent,
    },
  };
  const change = changeOf(message, stateKeys);
  if (change) context.change = change;
  if (order) {
    context.order = {
      orderNumber: order.orderNumber,
      orderState: order.orderState,
      shipmentState: order.shipmentState,
      paymentState: order.paymentState,
      stateKey: order.state?.id ? stateKeys[order.state.id] : undefined,
      totalCentAmount: order.totalPrice.centAmount,
      currencyCode: order.totalPrice.currencyCode,
      country: order.country,
      storeKey: order.store?.key,
      origin: order.origin,
      isGuest: !order.customerId,
      locale: order.locale,
      shippingCountry: order.shippingAddress?.country,
      billingCountry: order.billingAddress?.country,
      lineItemCount: order.lineItems.length,
      skus: order.lineItems.map((item) => item.variant?.sku).filter((sku): sku is string => !!sku),
      custom: { ...(order.custom?.fields ?? {}) },
    };
  }
  if (customer) {
    context.customer = {
      isEmailVerified: customer.isEmailVerified,
      locale: customer.locale,
      storeKeys: (customer.stores ?? []).map((store) => store.key),
      custom: { ...(customer.custom?.fields ?? {}) },
    };
  }
  return context;
};
