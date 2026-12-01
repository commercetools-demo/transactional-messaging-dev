// Shared with the Merchant Center app (see tools/sync-shared.mjs). Keep the only import below.
import Handlebars from 'handlebars';

// Isolated instance: no globally registered helpers. The connector and the Merchant Center preview both
// render with this file, so the preview shows what is sent.
const hbs = Handlebars.create();

/** The data every template receives: the localized texts as `messages`, plus the notification's own values. */
export const templateDataOf = (
  notificationData: Record<string, unknown>,
  messages?: Record<string, unknown>
): Record<string, unknown> => ({ ...(messages ? { messages } : {}), ...notificationData });

// The entities Handlebars' escapeExpression produces, and the characters they stand for.
const HANDLEBARS_ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#x27;': "'",
  '&#x60;': '`',
  '&#x3D;': '=',
};

/**
 * Turns Handlebars' HTML-escaped output back into plain text. Used only for outputs that are never parsed as
 * HTML: an email subject header and an SMS body. Rendering keeps Handlebars' escaping switched on, so a
 * template can never end up in an HTML context unescaped by accident.
 */
export const htmlEscapedToPlainText = (escaped: string): string =>
  escaped.replace(/&(?:amp|lt|gt|quot|#x27|#x60|#x3D);/g, (entity) => HANDLEBARS_ENTITIES[entity] ?? entity);

/** Subject lines are plain text: control characters and runs of whitespace become single spaces. */
export const renderSubject = (source: string, data: Record<string, unknown>): string =>
  htmlEscapedToPlainText(hbs.compile(source, { strict: false })(data))
    // eslint-disable-next-line no-control-regex
    .replace(/[\s\x00-\x1f\x7f]+/g, ' ')
    .trim();

/** The email body: values are HTML-escaped, as `{{value}}` does in SendGrid; `{{{value}}}` is inserted as it is. */
export const renderEmailHtml = (html: string, data: Record<string, unknown>): string =>
  hbs.compile(html, { strict: false })(data);

/** Returns the parser message if a subject or body does not compile, otherwise undefined. */
export const validateHandlebars = (source: string): string | undefined => {
  try {
    hbs.precompile(source);
    return undefined;
  } catch (error) {
    return (error as Error).message;
  }
};
