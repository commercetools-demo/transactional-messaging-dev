import { type FC, useMemo, useState } from 'react';
import { useIntl } from 'react-intl';
import { Route, Switch, useHistory, useRouteMatch } from 'react-router-dom';
import { useApplicationContext } from '@commercetools-frontend/application-shell-connectors';
import { useIsAuthorized } from '@commercetools-frontend/permissions';
import { useShowNotification } from '@commercetools-frontend/actions-global';
import {
  DOMAINS,
  NO_VALUE_FALLBACK,
  NOTIFICATION_KINDS_SIDE,
} from '@commercetools-frontend/constants';
import {
  Alert,
  Box,
  Button,
  ConfirmationDialog,
  DataTable,
  type DataTableColumnItem,
  DefaultPage,
  LoadingSpinner,
  Stack,
  Text,
} from '@commercetools/nimbus';
import { Add } from '@commercetools/nimbus-icons';
import { isNotificationKey } from '../../shared/notifications/keys';
import type { DataProfile } from '../../shared/rules-engine/catalog/data-profiles';
import { MAPPINGS_CONTAINER } from '../../shared/mappings/notification-mapping';
import { PERMISSIONS, TEMPLATE_PARTS_CONTAINER } from '../../constants';
import { getErrorMessage } from '../../helpers';
import {
  useCustomObjectDeleter,
  useCustomObjectsFetcher,
} from '../../hooks/use-custom-object-connector/use-custom-object-connector';
import { useTemplates, useTemplateWriter } from '../../hooks/use-templates';
import {
  includedKeys,
  parsePart,
  partsIncluding,
  type TemplatePart,
} from '../../templates/parts';
import { NOTIFICATION_LABELS } from '../mappings/mapping-helpers';
import messages from './messages';
import { mappedTemplateKeys, type TemplateKind } from './template-helpers';
import PartEdit from './part-edit';
import TemplateCreate from './template-create';
import TemplateEdit from './template-edit';
import type { TemplateLibrary } from './use-part-save';

type Row = {
  id: string;
  name: string;
  channel: TemplateKind;
  notification: DataProfile;
  updatedAt: string;
  /** The template's Custom Object key; for a part, the part key. */
  key: string;
  isPart: boolean;
};

const TYPE_LABELS = {
  email: messages.typeEmail,
  sms: messages.typeSms,
  part: messages.typePart,
} as const;

/** Templates and parts. Both are Custom Objects in the Project; the connector reads the templates. */
const TemplateList: FC = () => {
  const intl = useIntl();
  const history = useHistory();
  const match = useRouteMatch();
  const showNotification = useShowNotification();
  const canManage = useIsAuthorized({
    demandedPermissions: [PERMISSIONS.Manage],
  });
  const dataLocale = useApplicationContext(
    (context) => context.dataLocale ?? ''
  );
  const store = useTemplates();
  const writer = useTemplateWriter();
  const partObjects = useCustomObjectsFetcher({
    container: TEMPLATE_PARTS_CONTAINER,
    limit: 500,
  });
  const mappings = useCustomObjectsFetcher({
    container: MAPPINGS_CONTAINER,
    limit: 500,
  });
  const deleter = useCustomObjectDeleter();
  const [pendingDelete, setPendingDelete] = useState<Row | undefined>(
    undefined
  );

  const parts = useMemo(
    () =>
      (partObjects.customObjectsPaginatedResult?.results ?? [])
        .map((object) =>
          parsePart(object.key, object.value, object.lastModifiedAt)
        )
        .filter((part): part is TemplatePart => part !== undefined),
    [partObjects.customObjectsPaginatedResult]
  );
  const library: TemplateLibrary = useMemo(
    () => ({ parts, templates: store.templates }),
    [parts, store.templates]
  );
  const usedKeys = useMemo(
    () =>
      mappedTemplateKeys(mappings.customObjectsPaginatedResult?.results ?? []),
    [mappings.customObjectsPaginatedResult]
  );

  const notify = (kind: 'success' | 'error', text: string) =>
    showNotification({
      kind:
        kind === 'success'
          ? NOTIFICATION_KINDS_SIDE.success
          : NOTIFICATION_KINDS_SIDE.error,
      domain: DOMAINS.SIDE,
      text,
    });

  const refresh = () => {
    void store.refetch();
    void partObjects.refetch();
  };
  const closeAndRefresh = () => {
    refresh();
    history.push(match.url);
  };

  /** Templates and parts that include a part directly; it cannot be deleted while there are any. */
  const partUsers = (key: string): number =>
    library.templates.filter(
      ({ template }) =>
        template.channel === 'email' &&
        includedKeys(template.mjml).includes(key)
    ).length + partsIncluding(key, parts).length;

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    try {
      if (pendingDelete.isPart) {
        let failure: string | undefined;
        await deleter.execute({
          container: TEMPLATE_PARTS_CONTAINER,
          key: pendingDelete.key,
          onError(message?: string) {
            failure = message ?? 'Unknown error';
          },
        });
        if (failure !== undefined) throw new Error(failure);
      } else {
        await writer.remove(pendingDelete.key);
      }
    } catch (error) {
      notify(
        'error',
        intl.formatMessage(messages.deleteError, {
          message: (error as Error).message,
        })
      );
      throw error;
    }
    notify('success', intl.formatMessage(messages.deleteSuccess));
    setPendingDelete(undefined);
    refresh();
  };

  const loading = store.loading || partObjects.loading;
  const rows: Row[] = [
    ...store.templates.map(({ key, template, updatedAt }) => ({
      id: key,
      key,
      name: template.name,
      channel: template.channel,
      notification: template.notification,
      updatedAt,
      isPart: false,
    })),
    ...parts.map((part) => ({
      // Prefixed, so a part key never collides with a template key in the table.
      id: `part:${part.key}`,
      key: part.key,
      name: part.name,
      channel: 'part' as const,
      notification: part.notification,
      updatedAt: part.updatedAt ?? '',
      isPart: true,
    })),
  ].sort((a, b) => a.name.localeCompare(b.name));

  const columns: DataTableColumnItem<Row>[] = [
    {
      id: 'name',
      header: intl.formatMessage(messages.columnName),
      accessor: (row) => row.name,
    },
    {
      id: 'channel',
      header: intl.formatMessage(messages.columnType),
      accessor: (row) => intl.formatMessage(TYPE_LABELS[row.channel]),
    },
    {
      id: 'notification',
      header: intl.formatMessage(messages.columnNotification),
      accessor: (row) =>
        isNotificationKey(row.notification)
          ? intl.formatMessage(NOTIFICATION_LABELS[row.notification])
          : row.notification,
    },
    {
      id: 'updatedAt',
      header: intl.formatMessage(messages.columnModified),
      accessor: (row) =>
        row.updatedAt
          ? new Date(row.updatedAt).toLocaleString(dataLocale || undefined)
          : NO_VALUE_FALLBACK,
    },
    {
      id: 'actions',
      header: intl.formatMessage(messages.columnActions),
      accessor: (row) => (
        <Stack direction="row" gap="200">
          <Button
            size="xs"
            variant="outline"
            onPress={() =>
              history.push(
                row.isPart
                  ? `${match.url}/parts/${encodeURIComponent(row.key)}`
                  : `${match.url}/${encodeURIComponent(row.key)}`
              )
            }
          >
            {intl.formatMessage(canManage ? messages.edit : messages.view)}
          </Button>
          {canManage && (
            <Button
              size="xs"
              variant="outline"
              colorPalette="critical"
              onPress={() => setPendingDelete(row)}
            >
              {intl.formatMessage(messages.delete)}
            </Button>
          )}
        </Stack>
      ),
    },
  ];

  const partUserCount = pendingDelete?.isPart
    ? partUsers(pendingDelete.key)
    : 0;
  const blocked = pendingDelete
    ? pendingDelete.isPart
      ? partUserCount > 0
      : usedKeys.has(pendingDelete.key)
    : false;
  const deleteText = () => {
    const name = pendingDelete?.name ?? '';
    if (pendingDelete?.isPart) {
      return blocked
        ? intl.formatMessage(messages.partDeleteBlocked, {
            name,
            count: partUserCount,
          })
        : intl.formatMessage(messages.partDeleteBody, { name });
    }
    return intl.formatMessage(
      blocked ? messages.deleteBlocked : messages.deleteBody,
      { name }
    );
  };
  const loadError = store.error ?? partObjects.error;

  return (
    <DefaultPage.Root>
      <DefaultPage.Header>
        <DefaultPage.Title>
          {intl.formatMessage(messages.title)}
        </DefaultPage.Title>
        <DefaultPage.Subtitle>
          {intl.formatMessage(messages.subTitle)}
        </DefaultPage.Subtitle>
        <DefaultPage.Actions>
          {canManage && (
            <Button
              variant="solid"
              colorPalette="primary"
              onPress={() => history.push(`${match.url}/new`)}
            >
              <Add /> {intl.formatMessage(messages.addButton)}
            </Button>
          )}
        </DefaultPage.Actions>
      </DefaultPage.Header>
      <DefaultPage.Content>
        <Stack direction="column" gap="400">
          {loadError && (
            <Alert.Root colorPalette="critical">
              <Alert.Description>
                {getErrorMessage(loadError)}
              </Alert.Description>
            </Alert.Root>
          )}
          {loading && (
            <Stack alignItems="center">
              <LoadingSpinner />
            </Stack>
          )}
          {!loading && !loadError && rows.length === 0 && (
            <Alert.Root colorPalette="info">
              <Alert.Description>
                {intl.formatMessage(messages.emptyState)}
              </Alert.Description>
            </Alert.Root>
          )}
          {!loading && rows.length > 0 && (
            <Box>
              <DataTable columns={columns} rows={rows} allowsPinning={false} />
            </Box>
          )}
        </Stack>
        <Switch>
          <Route path={`${match.path}/new`}>
            <TemplateCreate library={library} onClose={closeAndRefresh} />
          </Route>
          {/* Before :key, so a part URL is never read as a template key. */}
          <Route path={`${match.path}/parts/:key`}>
            <PartEdit
              library={library}
              loading={loading}
              onClose={closeAndRefresh}
            />
          </Route>
          <Route path={`${match.path}/:key`}>
            <TemplateEdit
              library={library}
              loading={loading}
              onClose={closeAndRefresh}
            />
          </Route>
        </Switch>
        <ConfirmationDialog
          title={intl.formatMessage(messages.deleteTitle)}
          intent="destructive"
          confirmLabel={intl.formatMessage(messages.delete)}
          cancelLabel={intl.formatMessage(messages.cancel)}
          isOpen={Boolean(pendingDelete)}
          isConfirmDisabled={blocked}
          onOpenChange={(open) => {
            if (!open) setPendingDelete(undefined);
          }}
          onConfirm={confirmDelete}
          onCancel={() => setPendingDelete(undefined)}
        >
          <Text>{deleteText()}</Text>
        </ConfirmationDialog>
      </DefaultPage.Content>
    </DefaultPage.Root>
  );
};

export default TemplateList;
