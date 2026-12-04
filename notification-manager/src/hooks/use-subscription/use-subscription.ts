import {
  useMcMutation,
  useMcQuery,
} from '@commercetools-frontend/application-shell';
import { GRAPHQL_TARGETS } from '@commercetools-frontend/constants';
import type {
  TMutation,
  TMutation_UpdateSubscriptionArgs,
  TQuery,
  TQuery_SubscriptionArgs,
} from '../../types/generated/ctp';
import { SUBSCRIPTION_KEY } from '../../shared/rules-engine/listening/listening';
import GetSubscription from './get-subscription.ctp.graphql';
import UpdateSubscriptionMessages from './update-subscription-messages.ctp.graphql';

export type LiveSubscription = {
  id: string;
  version: number;
  messages: Array<{ resourceTypeId: string; types: string[] }>;
};

const context = { target: GRAPHQL_TARGETS.COMMERCETOOLS_PLATFORM };

/** The connector's Subscription. The app only ever sends setMessages: Connect owns the destination. */
export const useSubscription = () => {
  const { data, loading, error, refetch } = useMcQuery<
    TQuery,
    TQuery_SubscriptionArgs
  >(GetSubscription, {
    variables: { key: SUBSCRIPTION_KEY },
    context,
    errorPolicy: 'all',
  });
  const [mutate] = useMcMutation<TMutation, TMutation_UpdateSubscriptionArgs>(
    UpdateSubscriptionMessages
  );

  const forbidden = Boolean(
    error?.graphQLErrors?.some(
      (e: { message: string; extensions?: Record<string, unknown> }) =>
        /insufficient_scope|forbidden/i.test(
          `${e.extensions?.code ?? ''} ${e.message}`
        )
    )
  );
  const raw = data?.subscription;
  const subscription: LiveSubscription | undefined = raw
    ? {
        id: raw.id,
        version: raw.version,
        // Strip __typename so the value compares and sends cleanly.
        messages: raw.messages.map(
          ({
            resourceTypeId,
            types,
          }: {
            resourceTypeId: string;
            types: string[];
          }) => ({ resourceTypeId, types: [...types] })
        ),
      }
    : undefined;

  const updateMessages = async (
    target: { id: string; version: number },
    messages: Array<{ resourceTypeId: string; types: string[] }>
  ) => {
    const result = await mutate({
      context,
      variables: { id: target.id, version: target.version, messages },
    });
    return result.data?.updateSubscription;
  };

  return {
    subscription,
    notFound: !loading && !raw && !forbidden && !error,
    forbidden,
    loading,
    error: forbidden ? undefined : error,
    refetch,
    updateMessages,
  };
};
