import { useMemo } from 'react';
import {
  TEMPLATES_CONTAINER,
  parseNotificationTemplate,
  type NotificationTemplate,
} from '../shared/templates/notification-template';
import {
  useCustomObjectDeleter,
  useCustomObjectUpdater,
  useCustomObjectsFetcher,
} from './use-custom-object-connector/use-custom-object-connector';

/** A template as stored: its Custom Object key, and when it last changed. */
export type StoredTemplate = {
  key: string;
  template: NotificationTemplate;
  updatedAt: string;
};

/** Templates are few (one or two per notification and channel), so one page holds all of them. */
const LIMIT = 500;

/** Every template in the Project. Objects that are not valid templates are left out. */
export const useTemplates = () => {
  const { customObjectsPaginatedResult, loading, error, refetch } =
    useCustomObjectsFetcher({ container: TEMPLATES_CONTAINER, limit: LIMIT });
  const templates = useMemo<StoredTemplate[]>(
    () =>
      (customObjectsPaginatedResult?.results ?? []).flatMap((object) => {
        const template = parseNotificationTemplate(object.value);
        return template
          ? [{ key: object.key, template, updatedAt: object.lastModifiedAt }]
          : [];
      }),
    [customObjectsPaginatedResult]
  );
  return { templates, loading, error, refetch };
};

/** Writes and deletes templates. Each call throws with the API message when it fails. */
export const useTemplateWriter = () => {
  const updater = useCustomObjectUpdater();
  const deleter = useCustomObjectDeleter();

  const save = async (
    key: string,
    template: NotificationTemplate
  ): Promise<void> => {
    let failure: string | undefined;
    await updater.execute({
      draft: {
        container: TEMPLATES_CONTAINER,
        key,
        value: JSON.stringify(template),
      },
      onError(message?: string) {
        failure = message ?? 'Unknown error';
      },
    });
    if (failure !== undefined) throw new Error(failure);
  };

  const remove = async (key: string): Promise<void> => {
    let failure: string | undefined;
    await deleter.execute({
      container: TEMPLATES_CONTAINER,
      key,
      onError(message?: string) {
        failure = message ?? 'Unknown error';
      },
    });
    if (failure !== undefined) throw new Error(failure);
  };

  return { save, remove };
};

/** A new, random template key. Keys never come from names, so two templates can share a name. */
export const newTemplateKey = (): string => crypto.randomUUID();
