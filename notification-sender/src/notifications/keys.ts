// Shared with the Merchant Center app (see tools/sync-shared.mjs). Imports only from ../rules-engine, which
// is copied next to it (notification-manager/src/shared/rules-engine).
import { NOTIFICATION_PROFILES } from '../rules-engine/catalog/data-profiles';

export { CHANNELS, isChannel } from '../rules-engine/catalog/channels';
export type { Channel } from '../rules-engine/catalog/channels';

export const NOTIFICATION_KEYS = NOTIFICATION_PROFILES;

export type NotificationKey = (typeof NOTIFICATION_KEYS)[number];

export const isNotificationKey = (value: unknown): value is NotificationKey =>
  typeof value === 'string' && (NOTIFICATION_KEYS as readonly string[]).includes(value);
