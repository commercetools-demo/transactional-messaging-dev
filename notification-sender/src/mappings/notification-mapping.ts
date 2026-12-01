// Shared with the Merchant Center app (see tools/sync-shared.mjs). Keep the only imports below.
import { type Channel, type NotificationKey, isChannel, isNotificationKey } from '../notifications/keys';
import { TEMPLATE_KEY_PATTERN } from '../templates/notification-template';

/** Container of the notification mapping Custom Objects. */
export const MAPPINGS_CONTAINER = 'notification-mappings';

/** Maps one notification and channel to the template (a Custom Object in `notification-templates`) that is sent. */
export type NotificationMapping = {
  schemaVersion: 3;
  notification: NotificationKey;
  channel: Channel;
  enabled: boolean;
  /** Key of the template Custom Object. */
  templateKey: string;
};

export const mappingKey = (notification: NotificationKey, channel: Channel): string =>
  `${notification}-${channel}`;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Validates a Custom Object value. Returns undefined for anything that is not a usable mapping, so the
 * connector ignores it and the Merchant Center shows it as "Invalid".
 */
export const parseNotificationMapping = (value: unknown): NotificationMapping | undefined => {
  if (!isRecord(value) || value.schemaVersion !== 3) return undefined;
  const { notification, channel, enabled, templateKey } = value;
  if (!isNotificationKey(notification) || !isChannel(channel) || typeof enabled !== 'boolean') return undefined;
  if (typeof templateKey !== 'string' || !TEMPLATE_KEY_PATTERN.test(templateKey)) return undefined;
  return { schemaVersion: 3, notification, channel, enabled, templateKey };
};

/**
 * True for a mapping written by an earlier version, which pointed to a SendGrid template. Templates now live
 * in the Project, so such a mapping cannot be sent until a template is picked again.
 */
export const isOutdatedMapping = (value: unknown): boolean =>
  isRecord(value) &&
  (value.schemaVersion === 1 || value.schemaVersion === 2) &&
  isNotificationKey(value.notification) &&
  isChannel(value.channel);
