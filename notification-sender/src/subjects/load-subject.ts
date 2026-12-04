import type { Customer, CustomerPasswordTokenCreatedMessage, Message, Order } from '@commercetools/platform-sdk';
import { getOrderById } from '../ctp/order';
import { getCustomerById } from '../ctp/customer';
import { getCustomerFromOrder } from '../utils/order.utils';
import { statusOf } from '../errors/status';
import { isSupportedResourceType, type SupportedResourceType } from '../rules-engine/catalog/message-types';
import { loadStateKeys } from './state-keys';

export type MessageSubject = {
  resourceTypeId: SupportedResourceType;
  order?: Order;
  customer?: Customer;
  /** State id to key for every State the message or the order references. */
  stateKeys: Record<string, string>;
};

const orNotFound = async <T>(load: () => Promise<T>): Promise<T | undefined> => {
  try {
    return await load();
  } catch (error) {
    if (statusOf(error) === 404) return undefined;
    throw error;
  }
};

/**
 * Fetches what a catalog message is about. No side effects (never mints tokens).
 * Returns undefined when the resource no longer exists (404): there is nothing to send.
 */
export const loadMessageSubject = async (message: Message): Promise<MessageSubject | undefined> => {
  const resourceTypeId = message.resource.typeId;
  if (!isSupportedResourceType(resourceTypeId)) return undefined;

  if (resourceTypeId === 'order') {
    const order = await orNotFound(() => getOrderById(message.resource.id));
    if (!order) return undefined;
    // A deleted customer account does not stop a notification to the order's own email or address.
    const customer = await orNotFound(async () => getCustomerFromOrder(order));
    return { resourceTypeId, order, customer, stateKeys: await loadStateKeys(message, order) };
  }

  const customerId =
    resourceTypeId === 'customer-password-token'
      ? (message as CustomerPasswordTokenCreatedMessage).customerId
      : message.resource.id;
  const customer = await orNotFound(() => getCustomerById(customerId));
  if (!customer) return undefined;
  return { resourceTypeId, customer, stateKeys: {} };
};
