// Source: packages/notification-rules. Copied into the apps by tools/sync-shared.mjs.
import type { SupportedResourceType } from './message-types';
import { resourceTypeOf } from './message-types';

/** Today's notification keys. Do not rename: they are stored in templates and mappings. */
export const NOTIFICATION_PROFILES = [
  'customer-registration',
  'customer-password-reset',
  'order-confirmation',
  'order-state-change',
  'shipment-state-change',
  'order-refund',
] as const;

/** One per resource type: variables every message of that resource has. */
export const GENERIC_PROFILES = ['order-event', 'customer-event'] as const;

export const DATA_PROFILES = [...NOTIFICATION_PROFILES, ...GENERIC_PROFILES] as const;
export type DataProfile = (typeof DATA_PROFILES)[number];

export const isDataProfile = (value: unknown): value is DataProfile =>
  typeof value === 'string' && (DATA_PROFILES as readonly string[]).includes(value);

/** Message types with a dedicated builder. */
export const PROFILE_BY_MESSAGE_TYPE: Readonly<Record<string, DataProfile>> = {
  CustomerCreated: 'customer-registration',
  CustomerPasswordTokenCreated: 'customer-password-reset',
  OrderCreated: 'order-confirmation',
  OrderImported: 'order-confirmation',
  OrderStateChanged: 'order-state-change',
  OrderStateTransition: 'order-state-change',
  OrderShipmentStateChanged: 'shipment-state-change',
  ReturnInfoAdded: 'order-refund',
  ReturnInfoSet: 'order-refund',
};

export const GENERIC_PROFILE_BY_RESOURCE: Readonly<Record<SupportedResourceType, DataProfile>> = {
  order: 'order-event',
  customer: 'customer-event',
  'customer-password-token': 'customer-event',
};

/** The profile a message type produces: its dedicated one, else its resource's generic one. */
export const profileForMessageType = (messageType: string): DataProfile | undefined => {
  if (Object.prototype.hasOwnProperty.call(PROFILE_BY_MESSAGE_TYPE, messageType)) {
    return PROFILE_BY_MESSAGE_TYPE[messageType];
  }
  const resource = resourceTypeOf(messageType);
  return resource ? GENERIC_PROFILE_BY_RESOURCE[resource] : undefined;
};

/**
 * Whether a template written for `templateProfile` can be sent for every message type of a trigger.
 * True when the template uses the trigger resource's generic profile (every message of that resource has
 * those variables), or when every trigger message type produces exactly `templateProfile`.
 */
export const templateFitsTrigger = (
  templateProfile: DataProfile,
  trigger: { resourceTypeId: SupportedResourceType; messageTypes: readonly string[] }
): boolean => {
  if (GENERIC_PROFILE_BY_RESOURCE[trigger.resourceTypeId] === templateProfile) return true;
  return (
    trigger.messageTypes.length > 0 &&
    trigger.messageTypes.every((messageType) => profileForMessageType(messageType) === templateProfile)
  );
};
