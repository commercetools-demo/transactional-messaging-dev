import { useListeningSettings } from './use-listening-settings';
import { useSubscription } from './use-subscription/use-subscription';
import {
  toSubscriptionMessages,
  type ListeningSettings,
} from '../shared/rules-engine';

const CONFLICT_PATTERN = /concurrent|version/i;
const errorText = (error: unknown): string =>
  error instanceof Error
    ? error.message
    : typeof error === 'string'
    ? error
    : JSON.stringify(error);

/** Saves listening settings and applies them to the Subscription (setMessages only; one retry on a conflict). */
export const useApplyListening = () => {
  const stored = useListeningSettings();
  const live = useSubscription();

  const apply = async (settings: ListeningSettings) => {
    await stored.save(settings);
    if (!live.subscription) return;
    const wanted = toSubscriptionMessages(settings);
    try {
      await live.updateMessages(live.subscription, wanted);
    } catch (error) {
      if (!CONFLICT_PATTERN.test(errorText(error))) throw error;
      const fresh = (await live.refetch()).data?.subscription;
      if (!fresh) throw error;
      await live.updateMessages(
        { id: fresh.id, version: fresh.version },
        wanted
      );
    }
    await Promise.all([stored.refetch(), live.refetch()]);
  };

  return { listening: stored.settings, loading: stored.loading, apply };
};
