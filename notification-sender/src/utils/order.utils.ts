import type { Customer, Order } from '@commercetools/platform-sdk';
import { getCustomerById } from '../ctp/customer';

/**
 * The order's customer account, if it has one. Guest orders return undefined; a missing email is not an
 * error here, because the dispatcher skips each channel that has no recipient.
 */
export const getCustomerFromOrder = async (order: Order): Promise<Customer | undefined> =>
  order.customerId ? getCustomerById(order.customerId) : undefined;
