import {
  useCustomObjectFetcher,
  useCustomObjectUpdater,
} from './use-custom-object-connector/use-custom-object-connector';
import {
  DEFAULT_LISTENING,
  LISTENING_KEY,
  SETTINGS_CONTAINER,
  parseListeningSettings,
  type ListeningSettings,
} from '../shared/rules-engine/listening/listening';

/** Reads and saves transactional-messaging-settings/listening. A missing object means the defaults. */
export const useListeningSettings = () => {
  const { customObject, loading, error, refetch } = useCustomObjectFetcher({
    container: SETTINGS_CONTAINER,
    key: LISTENING_KEY,
  });
  const updater = useCustomObjectUpdater();
  const parsed = customObject
    ? parseListeningSettings(customObject.value)
    : undefined;

  const save = (settings: ListeningSettings) =>
    updater.execute({
      draft: {
        container: SETTINGS_CONTAINER,
        key: LISTENING_KEY,
        value: JSON.stringify(settings),
        // A version makes a concurrent change fail instead of being overwritten.
        ...(customObject ? { version: customObject.version } : {}),
      },
    });

  return {
    settings: parsed?.ok ? parsed.settings : DEFAULT_LISTENING,
    exists: Boolean(customObject),
    invalidErrors: parsed && !parsed.ok ? parsed.errors : [],
    loading,
    error,
    saving: updater.loading,
    save,
    refetch,
  };
};
