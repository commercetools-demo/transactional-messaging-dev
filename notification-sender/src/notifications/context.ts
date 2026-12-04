import type { Customer, Order } from '@commercetools/platform-sdk';
import type { DataProfile } from '../rules-engine/catalog/data-profiles';

/**
 * Channel-agnostic result of a handler. The dispatcher decides which channels send.
 * `customer` and `order` are used for the consent check and are never logged.
 */
export type NotificationContext = {
  /** The data profile the template data follows: a notification key, or a generic profile. */
  notification: DataProfile;
  locale: string;
  /** Exactly the data the email templates receive today. Keys must not be renamed. */
  templateData: Record<string, unknown>;
  recipients: { email?: string; phone?: string };
  customer?: Customer;
  order?: Order;
};
