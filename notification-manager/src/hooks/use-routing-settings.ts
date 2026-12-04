import {
  useCustomObjectFetcher,
  useCustomObjectUpdater,
} from './use-custom-object-connector/use-custom-object-connector';
import {
  DEFAULT_ROUTING,
  ROUTING_KEY,
  SETTINGS_CONTAINER,
  parseRoutingSettings,
  type RoutingSettings,
} from '../shared/rules-engine';

/** Reads and saves transactional-messaging-settings/routing. A missing or invalid object means mappings mode. */
export const useRoutingSettings = () => {
  const { customObject, loading, error, refetch } = useCustomObjectFetcher({
    container: SETTINGS_CONTAINER,
    key: ROUTING_KEY,
  });
  const updater = useCustomObjectUpdater();
  const settings =
    (customObject ? parseRoutingSettings(customObject.value) : undefined) ??
    DEFAULT_ROUTING;

  const save = async (mode: RoutingSettings['mode']) => {
    let failure: string | undefined;
    await updater.execute({
      draft: {
        container: SETTINGS_CONTAINER,
        key: ROUTING_KEY,
        value: JSON.stringify({ schemaVersion: 1, mode }),
        ...(customObject ? { version: customObject.version } : {}),
      },
      onError(message?: string) {
        failure = message ?? 'Unknown error';
      },
    });
    if (failure !== undefined) throw new Error(failure);
    await refetch();
  };

  return { settings, loading, error, saving: updater.loading, save, refetch };
};
