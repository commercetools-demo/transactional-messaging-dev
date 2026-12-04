// Source: packages/notification-rules. Copied into the apps by tools/sync-shared.mjs.
import { MESSAGE_TYPES_BY_RESOURCE, isSupportedResourceType } from '../catalog/message-types';
import type { SupportedResourceType } from '../catalog/message-types';

export const SETTINGS_CONTAINER = 'transactional-messaging-settings';
export const LISTENING_KEY = 'listening';
export const SUBSCRIPTION_KEY = 'transactional-messaging-subscription';

export type ListeningSettings = {
  schemaVersion: 1;
  /** Never an empty `types` list: an empty list would subscribe to every message of the resource. */
  messages: Array<{ resourceTypeId: SupportedResourceType; types: string[] }>;
};

/** What the connector listened to before listening settings existed (2.x), so upgrades change nothing. */
export const DEFAULT_LISTENING: ListeningSettings = {
  schemaVersion: 1,
  messages: [
    { resourceTypeId: 'customer', types: ['CustomerCreated'] },
    { resourceTypeId: 'customer-password-token', types: ['CustomerPasswordTokenCreated'] },
    {
      resourceTypeId: 'order',
      types: [
        'OrderCreated',
        'OrderImported',
        'OrderStateChanged',
        'OrderStateTransition',
        'OrderShipmentStateChanged',
        'ReturnInfoAdded',
        'ReturnInfoSet',
      ],
    },
  ],
};

type LiveMessage = { resourceTypeId: string; types?: readonly string[] | null };

/** Validates a stored value. Unknown resource types and message types are reported, not silently dropped. */
export const parseListeningSettings = (
  value: unknown
): { ok: true; settings: ListeningSettings } | { ok: false; errors: string[] } => {
  const errors: string[] = [];
  const object = value as { schemaVersion?: unknown; messages?: unknown } | null;
  if (typeof object !== 'object' || object === null || Array.isArray(object)) {
    return { ok: false, errors: ['listening settings must be an object'] };
  }
  if (object.schemaVersion !== 1) errors.push('schemaVersion must be 1');
  if (!Array.isArray(object.messages)) {
    errors.push('messages must be a list');
    return { ok: false, errors };
  }
  for (const entry of object.messages as unknown[]) {
    const item = entry as { resourceTypeId?: unknown; types?: unknown } | null;
    if (typeof item !== 'object' || item === null || !isSupportedResourceType(item.resourceTypeId)) {
      errors.push(`unsupported resource type: ${String((item as { resourceTypeId?: unknown } | null)?.resourceTypeId)}`);
      continue;
    }
    const resource = item.resourceTypeId;
    if (!Array.isArray(item.types) || item.types.length === 0) {
      errors.push(`${resource} needs at least one message type`);
      continue;
    }
    for (const type of item.types as unknown[]) {
      if (typeof type !== 'string' || !MESSAGE_TYPES_BY_RESOURCE[resource].includes(type)) {
        errors.push(`${String(type)} is not a ${resource} message type the connector supports`);
      }
    }
  }
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, settings: object as unknown as ListeningSettings };
};

const normalise = (messages: ReadonlyArray<LiveMessage>): Array<{ resourceTypeId: string; types: string[] }> => {
  const byResource = new Map<string, Set<string>>();
  for (const message of messages) {
    const types = byResource.get(message.resourceTypeId) ?? new Set<string>();
    for (const type of message.types ?? []) types.add(type);
    byResource.set(message.resourceTypeId, types);
  }
  return [...byResource.entries()]
    .map(([resourceTypeId, types]) => ({ resourceTypeId, types: [...types].sort() }))
    .filter((message) => message.types.length > 0)
    .sort((a, b) => (a.resourceTypeId < b.resourceTypeId ? -1 : a.resourceTypeId > b.resourceTypeId ? 1 : 0));
};

/**
 * The value for MessageSubscription: sorted, de-duplicated, resource entries without types removed.
 * Sorting makes the result stable, so comparing it with the live Subscription is a plain deep-equal.
 */
export const toSubscriptionMessages = (
  settings: ListeningSettings
): Array<{ resourceTypeId: string; types: string[] }> => normalise(settings.messages);

/**
 * True when the live Subscription delivers exactly the settings' message types. A live entry with an empty
 * `types` list means "every message of the resource", which never matches.
 */
export const subscriptionMatches = (settings: ListeningSettings, live: ReadonlyArray<LiveMessage>): boolean => {
  if (live.some((message) => !message.types || message.types.length === 0)) return false;
  return JSON.stringify(toSubscriptionMessages(settings)) === JSON.stringify(normalise(live));
};
