// Shared with the Merchant Center app (see tools/sync-shared.mjs). Keep the imports below to Handlebars and
// the shared renderer.
import Handlebars from 'handlebars';
import { htmlEscapedToPlainText } from '../notifications/render-email';

// Isolated instance: no globally registered helpers.
const hbs = Handlebars.create();

/** Twilio rejects bodies longer than 1600 characters. */
export const SMS_MAX_LENGTH = 1600;

/** Returns an error message if the template does not compile, otherwise undefined. */
export const validateSmsTemplate = (source: string): string | undefined => {
  try {
    hbs.precompile(source);
    return undefined;
  } catch (error) {
    return (error as Error).message;
  }
};

/**
 * Plain-text rendering: values appear as they are (no HTML entities), control characters other than line breaks
 * are dropped, runs of spaces collapse, and the result is trimmed. Missing variables render as empty.
 */
export const renderSms = (source: string, data: Record<string, unknown>): string =>
  htmlEscapedToPlainText(hbs.compile(source, { strict: false })(data))
    .replace(/\r\n?/g, '\n')
    // eslint-disable-next-line no-control-regex
    .replace(/[\x00-\x09\x0b-\x1f\x7f]/g, (char) => (char === '\t' ? ' ' : ''))
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
