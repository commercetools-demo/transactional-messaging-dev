import { PROFILE_BY_MESSAGE_TYPE } from '../rules-engine/catalog/data-profiles';
import { isNotificationKey } from './keys';
import type { NotificationKey } from './keys';

export * from './keys';

/** Message types with a dedicated notification: the dedicated data profiles, from the shared rules engine. */
export const NOTIFICATION_BY_MESSAGE_TYPE: Readonly<Record<string, NotificationKey>> = Object.fromEntries(
  Object.entries(PROFILE_BY_MESSAGE_TYPE).filter((entry): entry is [string, NotificationKey] =>
    isNotificationKey(entry[1])
  )
);

export const notificationForMessageType = (messageType: string): NotificationKey | undefined =>
  Object.prototype.hasOwnProperty.call(NOTIFICATION_BY_MESSAGE_TYPE, messageType)
    ? NOTIFICATION_BY_MESSAGE_TYPE[messageType]
    : undefined;
