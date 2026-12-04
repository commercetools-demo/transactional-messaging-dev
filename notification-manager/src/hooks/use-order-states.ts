import { useMemo } from 'react';
import { useMcQuery } from '@commercetools-frontend/application-shell';
import { GRAPHQL_TARGETS } from '@commercetools-frontend/constants';
import type { TQuery, TQuery_StatesArgs } from '../types/generated/ctp';
import GetOrderStates from './get-order-states.ctp.graphql';

export type OrderStateOption = {
  /** The State key, which is what rule conditions compare. */
  value: string;
  label: string;
  /** A State without a key cannot be used in a rule. */
  isDisabled: boolean;
};

type StateResult = {
  id: string;
  key?: string | null;
  nameAllLocales?: Array<{ locale: string; value: string }> | null;
};

/** States to options: the name in the data locale (else any name, else the key), disabled without a key. */
export const toOrderStateOptions = (
  states: readonly StateResult[],
  locale: string
): OrderStateOption[] =>
  states
    .map((state) => {
      const names = state.nameAllLocales ?? [];
      const name =
        names.find((n) => n.locale === locale)?.value ??
        names[0]?.value ??
        state.key ??
        state.id;
      return state.key
        ? {
            value: state.key,
            label: `${name} (${state.key})`,
            isDisabled: false,
          }
        : { value: state.id, label: name, isDisabled: true };
    })
    .sort((a, b) => a.label.localeCompare(b.label));

/** The Project's order States (type OrderState), for conditions on OrderStateTransition. */
export const useOrderStates = (locale: string) => {
  const { data, loading, error } = useMcQuery<TQuery, TQuery_StatesArgs>(
    GetOrderStates,
    {
      variables: { where: 'type="OrderState"', limit: 500 },
      context: { target: GRAPHQL_TARGETS.COMMERCETOOLS_PLATFORM },
    }
  );
  const options = useMemo(
    () => toOrderStateOptions(data?.states?.results ?? [], locale),
    [data, locale]
  );
  return { options, loading, error };
};
