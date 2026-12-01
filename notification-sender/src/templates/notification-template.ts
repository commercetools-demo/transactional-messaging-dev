// Shared with the Merchant Center app (see tools/sync-shared.mjs). Keep the only import below.
import { type NotificationKey, isNotificationKey } from '../notifications/keys';

/**
 * Templates live in the Project as Custom Objects, so any email provider can send them. The Merchant Center
 * writes them; the connector reads the one a mapping points to and fills in the variables itself.
 */
export const TEMPLATES_CONTAINER = 'notification-templates';

/** Custom Object key rules. The Merchant Center generates keys, so they never come from a name. */
export const TEMPLATE_KEY_PATTERN = /^[-_~.a-zA-Z0-9]{2,256}$/;

export type EmailTemplate = {
  schemaVersion: 1;
  channel: 'email';
  name: string;
  notification: NotificationKey;
  /** Handlebars, rendered without HTML escaping. */
  subject: string;
  /** The source the author edits. Parts are kept as mj-include tags. */
  mjml: string;
  /** Compiled from the MJML with every part copied in. Handlebars with HTML escaping; this is what is sent. */
  html: string;
};

export type SmsTemplate = {
  schemaVersion: 1;
  channel: 'sms';
  name: string;
  notification: NotificationKey;
  /** Handlebars, rendered as plain text. */
  text: string;
};

export type NotificationTemplate = EmailTemplate | SmsTemplate;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isText = (value: unknown): value is string => typeof value === 'string';

/** Validates a Custom Object value. Returns undefined for anything that is not a usable template. */
export const parseNotificationTemplate = (value: unknown): NotificationTemplate | undefined => {
  if (!isRecord(value) || value.schemaVersion !== 1) return undefined;
  const { channel, name, notification } = value;
  if (!isText(name) || !isNotificationKey(notification)) return undefined;
  if (channel === 'email') {
    const { subject, mjml, html } = value;
    if (!isText(subject) || !isText(mjml) || !isText(html)) return undefined;
    return { schemaVersion: 1, channel, name, notification, subject, mjml, html };
  }
  if (channel === 'sms') {
    const { text } = value;
    if (!isText(text)) return undefined;
    return { schemaVersion: 1, channel, name, notification, text };
  }
  return undefined;
};
