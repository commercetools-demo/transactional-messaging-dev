import type { Message, Order } from '@commercetools/platform-sdk';
import { getStateById } from '../ctp/state';
import { statusOf } from '../errors/status';

/** State ids a message or its order references: the order's workflow state and a transition's two states. */
export const referencedStateIds = (message: Message, order?: Order): string[] => {
  const ids = new Set<string>();
  if (order?.state?.id) ids.add(order.state.id);
  if (message.type === 'OrderStateTransition') {
    ids.add(message.state.id);
    if (message.oldState?.id) ids.add(message.oldState.id);
  }
  return [...ids];
};

/** State id to key. A State without a key, or one that no longer exists, is left out: conditions see a missing value. */
export const loadStateKeys = async (message: Message, order?: Order): Promise<Record<string, string>> => {
  const keys: Record<string, string> = {};
  for (const id of referencedStateIds(message, order)) {
    try {
      const state = await getStateById(id);
      if (state.key) keys[id] = state.key;
    } catch (error) {
      if (statusOf(error) !== 404) throw error;
    }
  }
  return keys;
};
