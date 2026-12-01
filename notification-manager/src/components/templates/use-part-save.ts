import { useIntl } from 'react-intl';
import { useShowNotification } from '@commercetools-frontend/actions-global';
import {
  DOMAINS,
  NOTIFICATION_KINDS_SIDE,
} from '@commercetools-frontend/constants';
import { TEMPLATE_PARTS_CONTAINER } from '../../constants';
import {
  useTemplateWriter,
  type StoredTemplate,
} from '../../hooks/use-templates';
import { useCustomObjectUpdater } from '../../hooks/use-custom-object-connector/use-custom-object-connector';
import type { NotificationKey } from '../../shared/notifications/keys';
import {
  newPartKey,
  partValue,
  templatesUsingPart,
  type TemplatePart,
} from '../../templates/parts';
import { loadMjml } from '../../templates/preview';
import { republishTemplates } from '../../templates/republish';
import messages from './messages';
import type { TemplateFormValues } from './template-helpers';

/** What the templates page knows about every template and part, for resolving includes. */
export type TemplateLibrary = {
  parts: TemplatePart[];
  templates: StoredTemplate[];
};

/** The MJML of every email template, for finding the ones that include a part. */
export const emailSources = (
  templates: ReadonlyArray<StoredTemplate>
): Array<{ id: string; mjml?: string }> =>
  templates.map(({ key, template }) => ({
    id: key,
    mjml: template.channel === 'email' ? template.mjml : undefined,
  }));

/**
 * Saves a part as a Custom Object, then saves again every template that uses it, because templates store
 * the compiled HTML with the old part copied in.
 */
export const usePartSave = (library: TemplateLibrary, onSaved: () => void) => {
  const intl = useIntl();
  const showNotification = useShowNotification();
  const updater = useCustomObjectUpdater();
  const writer = useTemplateWriter();

  const notify = (kind: 'success' | 'error', text: string) =>
    showNotification({
      kind:
        kind === 'success'
          ? NOTIFICATION_KINDS_SIDE.success
          : NOTIFICATION_KINDS_SIDE.error,
      domain: DOMAINS.SIDE,
      text,
    });

  return async (
    existingKey: string | undefined,
    values: TemplateFormValues
  ): Promise<void> => {
    const part: TemplatePart = {
      schemaVersion: 1,
      key:
        existingKey ??
        newPartKey(
          values.name,
          library.parts.map((existing) => existing.key)
        ),
      name: values.name.trim(),
      notification: values.notification as NotificationKey,
      mjml: values.content,
    };

    let failure: string | undefined;
    try {
      await updater.execute({
        draft: {
          container: TEMPLATE_PARTS_CONTAINER,
          key: part.key,
          value: JSON.stringify(partValue(part)),
        },
        onError(message?: string) {
          failure = message ?? 'Unknown error';
        },
      });
    } catch (error) {
      failure = error instanceof Error ? error.message : String(error);
    }
    if (failure !== undefined) {
      notify(
        'error',
        intl.formatMessage(messages.partSaveError, { message: failure })
      );
      return;
    }

    const parts = [
      ...library.parts.filter((existing) => existing.key !== part.key),
      part,
    ];
    const keys = templatesUsingPart(
      part.key,
      parts,
      emailSources(library.templates)
    );
    const result =
      keys.length > 0
        ? await republishTemplates({
            keys,
            templates: library.templates,
            parts,
            save: writer.save,
            compile: await loadMjml(),
          })
        : { updated: [], failed: [] };
    const nameOf = (key: string) =>
      library.templates.find((stored) => stored.key === key)?.template.name ??
      key;

    if (result.failed.length > 0) {
      notify(
        'error',
        intl.formatMessage(messages.partRepublishError, {
          count: result.failed.length,
          details: result.failed
            .map(({ key, message }) => `${nameOf(key)}: ${message}`)
            .join('; '),
        })
      );
    } else {
      notify(
        'success',
        intl.formatMessage(messages.partSaveSuccess, {
          count: result.updated.length,
        })
      );
    }
    onSaved();
  };
};
