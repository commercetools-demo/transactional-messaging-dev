import { useIntl } from 'react-intl';
import { useShowNotification } from '@commercetools-frontend/actions-global';
import {
  DOMAINS,
  NOTIFICATION_KINDS_SIDE,
} from '@commercetools-frontend/constants';
import { newTemplateKey, useTemplateWriter } from '../../hooks/use-templates';
import messages from './messages';
import {
  buildTemplateValue,
  type TemplateFormValues,
} from './template-helpers';

/**
 * Saves a template as a Custom Object: the compiled HTML the connector sends, plus the MJML and the
 * notification, so it can be edited again. A new template gets a random key.
 */
export const useTemplateSave = (onSaved: () => void) => {
  const intl = useIntl();
  const showNotification = useShowNotification();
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
    values: TemplateFormValues,
    html: string
  ): Promise<void> => {
    const channel = values.channel;
    if (channel === 'part')
      throw new Error('Parts are saved with usePartSave.');
    try {
      await writer.save(
        existingKey ?? newTemplateKey(),
        buildTemplateValue({ ...values, channel }, html)
      );
    } catch (error) {
      notify(
        'error',
        intl.formatMessage(messages.saveError, {
          message: (error as Error).message,
        })
      );
      return;
    }
    notify('success', intl.formatMessage(messages.saveSuccess));
    onSaved();
  };
};
