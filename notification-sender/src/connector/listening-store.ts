import type { ByProjectKeyRequestBuilder } from '@commercetools/platform-sdk';
import {
  DEFAULT_LISTENING,
  LISTENING_KEY,
  SETTINGS_CONTAINER,
  parseListeningSettings,
} from '../rules-engine/listening/listening';
import type { ListeningSettings } from '../rules-engine/listening/listening';

const statusOf = (error: unknown): number | undefined => {
  const e = error as { statusCode?: unknown; body?: { statusCode?: unknown } };
  for (const candidate of [e?.statusCode, e?.body?.statusCode]) {
    if (typeof candidate === 'number') return candidate;
  }
  return undefined;
};

/**
 * Reads the merchant's listening settings. When there are none yet (first deploy, or an upgrade from 2.x),
 * writes DEFAULT_LISTENING so the Merchant Center shows what the Subscription delivers.
 * When the stored value is invalid, returns the defaults and the errors, and does NOT overwrite it:
 * the merchant fixes it in the Merchant Center.
 */
export const loadListeningSettings = async (
  apiRoot: ByProjectKeyRequestBuilder
): Promise<{
  settings: ListeningSettings;
  source: 'stored' | 'created-default' | 'invalid-stored';
  errors: string[];
}> => {
  const object = apiRoot
    .customObjects()
    .withContainerAndKey({ container: SETTINGS_CONTAINER, key: LISTENING_KEY });
  try {
    const { body } = await object.get().execute();
    const parsed = parseListeningSettings(body.value);
    return parsed.ok
      ? { settings: parsed.settings, source: 'stored', errors: [] }
      : { settings: DEFAULT_LISTENING, source: 'invalid-stored', errors: parsed.errors };
  } catch (error) {
    if (statusOf(error) !== 404) throw error;
  }
  await apiRoot
    .customObjects()
    .post({ body: { container: SETTINGS_CONTAINER, key: LISTENING_KEY, value: DEFAULT_LISTENING } })
    .execute();
  return { settings: DEFAULT_LISTENING, source: 'created-default', errors: [] };
};
