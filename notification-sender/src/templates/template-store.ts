import { createApiRoot } from '../client/create.client';
import { TEMPLATES_CONTAINER, parseNotificationTemplate, type NotificationTemplate } from './notification-template';

export type TemplateLookup =
  | { status: 'found'; template: NotificationTemplate }
  | { status: 'missing' }
  | { status: 'invalid' };

const statusOf = (error: unknown): number | undefined => {
  const e = error as { statusCode?: unknown; body?: { statusCode?: unknown } };
  for (const candidate of [e?.statusCode, e?.body?.statusCode]) {
    if (typeof candidate === 'number') return candidate;
  }
  return undefined;
};

/**
 * Reads the one template a mapping points to. A template that does not exist, or is not a valid template,
 * is reported so the channel is skipped. Any other API error is thrown and decides the retry.
 */
export const loadTemplate = async (key: string): Promise<TemplateLookup> => {
  try {
    const { body } = await createApiRoot()
      .customObjects()
      .withContainerAndKey({ container: TEMPLATES_CONTAINER, key })
      .get()
      .execute();
    const template = parseNotificationTemplate(body.value);
    return template ? { status: 'found', template } : { status: 'invalid' };
  } catch (error) {
    if (statusOf(error) === 404) return { status: 'missing' };
    throw error;
  }
};
