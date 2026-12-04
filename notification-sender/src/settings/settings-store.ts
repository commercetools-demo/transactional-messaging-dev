import { createApiRoot } from '../client/create.client';
import {
  DEFAULT_ROUTING,
  ROUTING_KEY,
  parseRoutingSettings,
  type RoutingSettings,
} from '../rules-engine/settings/routing';
import { SETTINGS_CONTAINER } from '../rules-engine/listening/listening';
import { statusOf } from '../errors/status';

/** Reads the routing mode once per message. Missing (404) or invalid gives DEFAULT_ROUTING. Other errors throw. */
export const loadRoutingSettings = async (): Promise<RoutingSettings> => {
  try {
    const { body } = await createApiRoot()
      .customObjects()
      .withContainerAndKey({ container: SETTINGS_CONTAINER, key: ROUTING_KEY })
      .get()
      .execute();
    return parseRoutingSettings(body.value) ?? DEFAULT_ROUTING;
  } catch (error) {
    if (statusOf(error) === 404) return DEFAULT_ROUTING;
    throw error;
  }
};
