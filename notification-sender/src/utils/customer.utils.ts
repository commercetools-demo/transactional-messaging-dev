import type { Customer, Order } from '@commercetools/platform-sdk';
import { findLocale as findLocaleWith } from '../notifications/template-data';
import { readDefaultLocale } from './config.utils';
import { resolveRecipientPhone } from '../sms/phone';

export const findLocale = (customer?: Customer, order?: Order) =>
  findLocaleWith(customer, order, readDefaultLocale());

/** Narrows a template value to a usable email recipient; empty values become undefined. */
export const recipientOf = (value: unknown): string | undefined =>
  typeof value === 'string' && value.length > 0 ? value : undefined;

/**
 * Where a notification goes: the order's email, else the customer's, and the best valid mobile number.
 * The single definition, shared by the dispatch of rules and the rule context, so a condition on "has a phone"
 * can never disagree with what the SMS channel sends to.
 */
export const recipientsOf = (customer?: Customer, order?: Order): { email?: string; phone?: string } => ({
  email: recipientOf(order?.customerEmail || customer?.email),
  phone: resolveRecipientPhone(customer, order),
});
