import { type FC } from 'react';
import { useIntl } from 'react-intl';
import { useParams } from 'react-router';
import { useIsAuthorized } from '@commercetools-frontend/permissions';
import { Alert, LoadingSpinner, Stack } from '@commercetools/nimbus';
import { PERMISSIONS } from '../../constants';
import { useLocalizations } from '../../hooks/use-localizations';
import { isNotificationKey } from '../../shared/notifications/keys';
import messages from './messages';
import TemplateForm from './template-form';
import type { TemplateFormValues } from './template-helpers';
import type { TemplateLibrary } from './use-part-save';
import { useTemplateSave } from './use-template-save';

type Props = {
  library: TemplateLibrary;
  loading: boolean;
  onClose: () => void;
};

const TemplateEdit: FC<Props> = ({ library, loading, onClose }) => {
  const intl = useIntl();
  const { key } = useParams<{ key: string }>();
  const canManage = useIsAuthorized({
    demandedPermissions: [PERMISSIONS.Manage],
  });
  const { localizations, loading: localizationsLoading } = useLocalizations();
  const save = useTemplateSave(onClose);

  if (loading || localizationsLoading) {
    return (
      <Stack alignItems="center">
        <LoadingSpinner />
      </Stack>
    );
  }
  const stored = library.templates.find((candidate) => candidate.key === key);
  if (!stored) {
    return (
      <Alert.Root colorPalette="critical">
        <Alert.Description>
          {intl.formatMessage(messages.templateNotFound)}
        </Alert.Description>
      </Alert.Root>
    );
  }

  const { template } = stored;
  const initialValues: TemplateFormValues = {
    name: template.name,
    channel: template.channel,
    // Templates for the generic order-event / customer-event profiles are authored in the rules UI (phase 5).
    notification: isNotificationKey(template.notification)
      ? template.notification
      : '',
    subject: template.channel === 'email' ? template.subject : '',
    content: template.channel === 'email' ? template.mjml : template.text,
  };

  return (
    <TemplateForm
      mode="edit"
      title={intl.formatMessage(messages.editTitle)}
      initialValues={initialValues}
      localizations={localizations}
      canManage={canManage}
      parts={library.parts}
      onSubmit={(values, html) => save(stored.key, values, html)}
      onClose={onClose}
    />
  );
};

export default TemplateEdit;
