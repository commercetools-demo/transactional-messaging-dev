import type { ByProjectKeyRequestBuilder, Destination, SubscriptionDraft } from '@commercetools/platform-sdk';

import { SUBSCRIPTION_KEY } from '../rules-engine/listening/listening';

export { SUBSCRIPTION_KEY };

const findByKey = async (apiRoot: ByProjectKeyRequestBuilder) => {
  const { body } = await apiRoot
    .subscriptions()
    .get({ queryArgs: { where: `key = "${SUBSCRIPTION_KEY}"` } })
    .execute();
  return body.results[0];
};

/**
 * Creates the subscription, or updates its destination and messages in place.
 * Updating in place avoids the window where no subscription exists. postDeploy is the ONLY caller allowed to
 * change the destination (Connect owns it); the Merchant Center only ever sends setMessages.
 */
export const ensureSubscription = async (
  apiRoot: ByProjectKeyRequestBuilder,
  destination: Destination,
  messages: NonNullable<SubscriptionDraft['messages']>
): Promise<'created' | 'updated'> => {
  const existing = await findByKey(apiRoot);
  if (!existing) {
    await apiRoot
      .subscriptions()
      .post({
        body: { key: SUBSCRIPTION_KEY, destination, messages },
      })
      .execute();
    return 'created';
  }

  await apiRoot
    .subscriptions()
    .withKey({ key: SUBSCRIPTION_KEY })
    .post({
      body: {
        version: existing.version,
        actions: [
          { action: 'changeDestination', destination },
          { action: 'setMessages', messages },
        ],
      },
    })
    .execute();
  return 'updated';
};

/** Removes the subscription if it exists. Merchant data is never touched. */
export const deleteSubscription = async (apiRoot: ByProjectKeyRequestBuilder): Promise<boolean> => {
  const existing = await findByKey(apiRoot);
  if (!existing) return false;
  await apiRoot
    .subscriptions()
    .withKey({ key: SUBSCRIPTION_KEY })
    .delete({ queryArgs: { version: existing.version } })
    .execute();
  return true;
};
