import type { Message } from '@commercetools/platform-sdk';
import { handleCustomerCreated } from '../handlers/customer-registration.handler';
import { handleCustomerPasswordTokenCreated } from '../handlers/customer-password-token-creation.handler';
import { handleOrderCreatedMessage } from '../handlers/order-confirmation.handler';
import { handleOrderStateChanged } from '../handlers/order-state-change.handler';
import { handleOrderStateTransitioned } from '../handlers/order-state-transitioned.handler';
import { handleShipmentStateChanged } from '../handlers/shipment-state-change.handler';
import { handleReturnInfo } from '../handlers/order-refund.handler';
import { readDefaultLocale } from '../utils/config.utils';
import { recipientsOf } from '../utils/customer.utils';
import { GENERIC_PROFILE_BY_RESOURCE } from '../rules-engine/catalog/data-profiles';
import type { MessageSubject } from '../subjects/load-subject';
import type { NotificationContext } from './context';
import { buildCustomerEventData, buildOrderEventData } from './template-data';

/**
 * The nine message types with a dedicated builder. Fetches what it needs and may mint tokens (CustomerCreated,
 * CustomerPasswordTokenCreated), so call it only once something is going to be sent.
 */
export const buildDedicatedContext = (message: Message, languages: string[]): Promise<NotificationContext | undefined> => {
  switch (message.type) {
    case 'CustomerCreated':
      return handleCustomerCreated(message, languages);
    case 'CustomerPasswordTokenCreated':
      return handleCustomerPasswordTokenCreated(message, languages);
    case 'OrderImported':
    case 'OrderCreated':
      return handleOrderCreatedMessage(message, languages);
    case 'OrderStateChanged':
      return handleOrderStateChanged(message, languages);
    case 'OrderShipmentStateChanged':
      return handleShipmentStateChanged(message, languages);
    case 'OrderStateTransition':
      return handleOrderStateTransitioned(message, languages);
    case 'ReturnInfoAdded':
    case 'ReturnInfoSet':
      return handleReturnInfo(message, languages);
    default:
      return Promise.resolve(undefined);
  }
};

/** Variables every message of the resource has, from the already loaded subject. No side effects. */
const buildGenericContext = (message: Message, subject: MessageSubject, languages: string[]): NotificationContext | undefined => {
  const defaultLocale = readDefaultLocale();
  const { order, customer } = subject;
  if (order) {
    const { locale, templateData } = buildOrderEventData({ order, customer, languages, defaultLocale, messageType: message.type });
    return { notification: GENERIC_PROFILE_BY_RESOURCE.order, locale, templateData, recipients: recipientsOf(customer, order), customer, order };
  }
  if (customer) {
    const { locale, templateData } = buildCustomerEventData({ customer, defaultLocale, messageType: message.type });
    return {
      notification: GENERIC_PROFILE_BY_RESOURCE[subject.resourceTypeId],
      locale,
      templateData,
      recipients: recipientsOf(customer),
      customer,
    };
  }
  return undefined;
};

/**
 * Builds the template data for a message whose subject is loaded. For the nine message types with a dedicated
 * builder it uses that builder (which may mint a token) and adds every generic variable underneath it, so a
 * template for the generic profile also works for these messages ("superset contract": dedicated fields win).
 * Any other catalog message gets the generic data only.
 */
export const buildNotificationContext = async (
  message: Message,
  subject: MessageSubject,
  languages: string[]
): Promise<NotificationContext | undefined> => {
  const generic = buildGenericContext(message, subject, languages);
  const dedicated = await buildDedicatedContext(message, languages);
  if (!dedicated) return generic;
  return { ...dedicated, templateData: { ...generic?.templateData, ...dedicated.templateData } };
};
