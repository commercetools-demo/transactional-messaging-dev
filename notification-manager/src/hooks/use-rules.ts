import { useMemo } from 'react';
import {
  RULES_CONTAINER,
  parseNotificationRule,
  type NotificationRule,
} from '../shared/rules-engine';
import {
  useCustomObjectDeleter,
  useCustomObjectUpdater,
  useCustomObjectsFetcher,
} from './use-custom-object-connector/use-custom-object-connector';

/** A rule as stored. An invalid object is kept with its errors, so the list can show and delete it. */
export type StoredRuleObject = {
  key: string;
  id: string;
  version: number;
  updatedAt: string;
  rule?: NotificationRule;
  errors?: string[];
};

const LIMIT = 500;

export const toStoredRules = (
  results: ReadonlyArray<{
    id: string;
    key: string;
    version: number;
    lastModifiedAt: string;
    value: unknown;
  }>
): StoredRuleObject[] =>
  results.map((object) => {
    const parsed = parseNotificationRule(object.value);
    const base = {
      key: object.key,
      id: object.id,
      version: object.version,
      updatedAt: object.lastModifiedAt,
    };
    return parsed.ok
      ? { ...base, rule: parsed.rule }
      : { ...base, errors: parsed.errors };
  });

export const useRules = () => {
  const { customObjectsPaginatedResult, loading, error, refetch } =
    useCustomObjectsFetcher({ container: RULES_CONTAINER, limit: LIMIT });
  const rules = useMemo(
    () => toStoredRules(customObjectsPaginatedResult?.results ?? []),
    [customObjectsPaginatedResult]
  );
  return { rules, loading, error, refetch };
};

export const newRuleKey = (): string => crypto.randomUUID();

/** Writes and deletes rules. Pass `version` to fail on a concurrent change instead of overwriting it. */
export const useRuleWriter = () => {
  const updater = useCustomObjectUpdater();
  const deleter = useCustomObjectDeleter();

  const save = async (
    key: string,
    rule: NotificationRule,
    version?: number
  ): Promise<void> => {
    let failure: string | undefined;
    await updater.execute({
      draft: {
        container: RULES_CONTAINER,
        key,
        value: JSON.stringify(rule),
        ...(version !== undefined ? { version } : {}),
      },
      onError(message?: string) {
        failure = message ?? 'Unknown error';
      },
    });
    if (failure !== undefined) throw new Error(failure);
  };

  const remove = async (key: string, version?: number): Promise<void> => {
    let failure: string | undefined;
    await deleter.execute({
      container: RULES_CONTAINER,
      key,
      ...(version !== undefined ? { version } : {}),
      onError(message?: string) {
        failure = message ?? 'Unknown error';
      },
    });
    if (failure !== undefined) throw new Error(failure);
  };

  return { save, remove };
};
