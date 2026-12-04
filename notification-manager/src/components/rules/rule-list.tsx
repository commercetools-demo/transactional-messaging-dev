import { type FC, useState } from 'react';
import { useIntl } from 'react-intl';
import { Route, Switch, useHistory, useRouteMatch } from 'react-router-dom';
import { useApplicationContext } from '@commercetools-frontend/application-shell-connectors';
import { useIsAuthorized } from '@commercetools-frontend/permissions';
import { useShowNotification } from '@commercetools-frontend/actions-global';
import {
  DOMAINS,
  NOTIFICATION_KINDS_SIDE,
} from '@commercetools-frontend/constants';
import {
  Alert,
  Badge,
  Box,
  Button,
  ConfirmationDialog,
  DataTable,
  type DataTableColumnItem,
  DefaultPage,
  LoadingSpinner,
  Stack,
  Switch as ToggleSwitch,
  Text,
} from '@commercetools/nimbus';
import { Add } from '@commercetools/nimbus-icons';
import { PERMISSIONS } from '../../constants';
import { getErrorMessage } from '../../helpers';
import {
  useRules,
  useRuleWriter,
  newRuleKey,
  type StoredRuleObject,
} from '../../hooks/use-rules';
import { useTemplates } from '../../hooks/use-templates';
import { useRoutingSettings } from '../../hooks/use-routing-settings';
import { useApplyListening } from '../../hooks/use-apply-listening';
import { useCustomObjectsFetcher } from '../../hooks/use-custom-object-connector/use-custom-object-connector';
import {
  MAPPINGS_CONTAINER,
  parseNotificationMapping,
  type NotificationMapping,
} from '../../shared/mappings/notification-mapping';
import { NOTIFICATION_LABELS } from '../mappings/mapping-helpers';
import { fieldsFor, type NotificationRule } from '../../shared/rules-engine';
import { ConditionSummary } from '../../shared/rule-builder';
import messages from './messages';
import RuleEditor from './rule-editor';
import { convertMappingsToRules } from './routing-actions';
import {
  duplicateRule,
  movePriority,
  ruleStatuses,
  rulesFromMappings,
  sortRules,
  withTriggerTypes,
  type RuleStatus,
} from './rule-helpers';

type Pending =
  | { kind: 'delete'; rule: StoredRuleObject }
  | { kind: 'convert' }
  | { kind: 'activate' }
  | { kind: 'back' };

const STATUS_MESSAGES = {
  ok: [messages.statusOk, undefined],
  invalid: [messages.statusInvalid, undefined],
  'not-listening': [messages.statusNotListening, messages.hintNotListening],
  'template-missing': [
    messages.statusTemplateMissing,
    messages.hintTemplateMissing,
  ],
  'template-does-not-fit': [
    messages.statusTemplateDoesNotFit,
    messages.hintTemplateDoesNotFit,
  ],
} as const;

const RuleList: FC = () => {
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
  const store = useRules();
  const writer = useRuleWriter();
  const { templates } = useTemplates();
  const routing = useRoutingSettings();
  const listeningApi = useApplyListening();
  const mappingObjects = useCustomObjectsFetcher({
    container: MAPPINGS_CONTAINER,
    limit: 500,
  });
  const [pending, setPending] = useState<Pending | undefined>();
  const [busy, setBusy] = useState(false);

  const notify = (kind: 'success' | 'error', text: string) =>
    showNotification({
      kind:
        kind === 'success'
          ? NOTIFICATION_KINDS_SIDE.success
          : NOTIFICATION_KINDS_SIDE.error,
      domain: DOMAINS.SIDE,
      text,
    });

  const valid = store.rules.filter(
    (r): r is StoredRuleObject & { rule: NotificationRule } => Boolean(r.rule)
  );
  const sorted = sortRules(valid.map((r) => ({ ...r, key: r.key })));
  const mode = routing.settings.mode;
  const templateNames = new Map(
    templates.map(({ key, template }) => [key, template.name])
  );

  const mappings: NotificationMapping[] = (
    mappingObjects.customObjectsPaginatedResult?.results ?? []
  ).flatMap((object) => {
    const mapping = parseNotificationMapping(object.value);
    return mapping ? [mapping] : [];
  });
  const enabledCount = valid.filter((r) => r.rule.enabled).length;

  const save = async (row: StoredRuleObject, rule: NotificationRule) => {
    try {
      await writer.save(row.key, rule, row.version);
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error);
      notify(
        'error',
        /concurrent|version/i.test(text)
          ? intl.formatMessage(messages.conflict)
          : intl.formatMessage(messages.saveError, { message: text })
      );
      throw error;
    }
  };

  const move = async (
    row: StoredRuleObject & { rule: NotificationRule },
    direction: -1 | 1
  ) => {
    setBusy(true);
    try {
      for (const changed of movePriority(sorted, row.key, direction)) {
        const target = valid.find((r) => r.key === changed.key);
        if (target) await save(target, changed.rule);
      }
    } catch {
      /* already reported */
    } finally {
      await store.refetch();
      setBusy(false);
    }
  };

  const confirm = async () => {
    const action = pending;
    setPending(undefined);
    if (!action) return;
    setBusy(true);
    try {
      if (action.kind === 'delete') {
        await writer.remove(action.rule.key, action.rule.version);
        notify('success', intl.formatMessage(messages.deleted));
      } else if (action.kind === 'activate') {
        await routing.save('rules');
        notify('success', intl.formatMessage(messages.modeSaved));
      } else if (action.kind === 'back') {
        await routing.save('mappings');
        notify('success', intl.formatMessage(messages.modeSaved));
      } else {
        const result = await convertMappingsToRules({
          rules: rulesFromMappings(
            mappings,
            () => crypto.randomUUID(),
            (key) =>
              `${intl.formatMessage(NOTIFICATION_LABELS[key])} (from mappings)`
          ),
          newKey: newRuleKey,
          saveRule: (key, rule) => writer.save(key, rule),
          ensureListening: async (rules) => {
            let settings = listeningApi.listening;
            for (const rule of rules)
              settings = withTriggerTypes(settings, rule.trigger);
            await listeningApi.apply(settings);
          },
          setMode: (m) => routing.save(m),
        });
        notify(
          result.ok ? 'success' : 'error',
          result.ok
            ? intl.formatMessage(messages.convertDone, {
                count: result.created,
              })
            : intl.formatMessage(messages.convertFailed, {
                count: result.created,
                message: result.message,
              })
        );
      }
    } catch (error) {
      notify(
        'error',
        intl.formatMessage(messages.saveError, {
          message: error instanceof Error ? error.message : String(error),
        })
      );
    } finally {
      await Promise.all([store.refetch(), routing.refetch()]);
      setBusy(false);
    }
  };

  const toggle = async (
    row: StoredRuleObject & { rule: NotificationRule },
    enabled: boolean
  ) => {
    setBusy(true);
    try {
      await save(row, { ...row.rule, enabled });
    } catch {
      /* already reported */
    } finally {
      await store.refetch();
      setBusy(false);
    }
  };

  const duplicate = async (
    row: StoredRuleObject & { rule: NotificationRule }
  ) => {
    setBusy(true);
    try {
      await writer.save(
        newRuleKey(),
        duplicateRule(
          row.rule,
          intl.formatMessage({
            id: 'Rules.copySuffix',
            defaultMessage: ' (copy)',
          })
        )
      );
    } catch (error) {
      notify(
        'error',
        intl.formatMessage(messages.saveError, {
          message: error instanceof Error ? error.message : String(error),
        })
      );
    } finally {
      await store.refetch();
      setBusy(false);
    }
  };

  const loadError = store.error ?? routing.error;
  const loading = store.loading || routing.loading;

  const channelLabel = (channel: 'email' | 'sms') =>
    intl.formatMessage(
      channel === 'email' ? messages.channelEmail : messages.channelSms
    );

  const rows = store.rules
    .map((object) => ({
      object,
      order: object.rule ? sorted.findIndex((s) => s.key === object.key) : 1e6,
    }))
    .sort((a, b) => a.order - b.order)
    .map(({ object }) => object);

  const columns: DataTableColumnItem<StoredRuleObject>[] = [
    {
      id: 'priority',
      header: intl.formatMessage(messages.columnPriority),
      accessor: (row) => (row.rule ? String(row.rule.priority) : '—'),
    },
    {
      id: 'name',
      header: intl.formatMessage(messages.columnName),
      accessor: (row) =>
        row.rule?.name ??
        intl.formatMessage(messages.invalidRule, {
          errors: (row.errors ?? []).join('; '),
        }),
    },
    {
      id: 'when',
      header: intl.formatMessage(messages.columnWhen),
      accessor: (row) => row.rule?.trigger.messageTypes.join(', ') ?? '—',
    },
    {
      id: 'if',
      header: intl.formatMessage(messages.columnIf),
      accessor: (row) =>
        row.rule ? (
          <ConditionSummary
            value={row.rule.condition}
            fields={fieldsFor(row.rule.trigger)}
          />
        ) : (
          '—'
        ),
    },
    {
      id: 'then',
      header: intl.formatMessage(messages.columnThen),
      accessor: (row) =>
        row.rule
          ? row.rule.actions
              .map(
                (a) =>
                  `${channelLabel(a.channel)}: ${
                    templateNames.get(a.templateKey) ?? a.templateKey
                  }`
              )
              .join(' · ')
          : '—',
    },
    {
      id: 'enabled',
      header: intl.formatMessage(messages.columnEnabled),
      accessor: (row) =>
        row.rule ? (
          <ToggleSwitch
            aria-label={`${intl.formatMessage(messages.columnEnabled)} ${
              row.rule.name
            }`}
            isSelected={row.rule.enabled}
            isDisabled={!canManage || busy}
            onChange={(selected: boolean) =>
              void toggle(row as never, selected)
            }
          />
        ) : (
          '—'
        ),
    },
    {
      id: 'status',
      header: intl.formatMessage(messages.columnStatus),
      accessor: (row) => {
        const statuses: RuleStatus[] = row.rule
          ? ruleStatuses({
              rule: row.rule,
              listening: listeningApi.listening,
              templates,
            })
          : ['invalid'];
        return (
          <Stack direction="row" gap="100" flexWrap="wrap">
            {statuses.map((status) => (
              <Badge
                key={status}
                colorPalette={status === 'ok' ? 'positive' : 'warning'}
                title={
                  STATUS_MESSAGES[status][1]
                    ? intl.formatMessage(STATUS_MESSAGES[status][1]!)
                    : undefined
                }
              >
                {intl.formatMessage(STATUS_MESSAGES[status][0])}
              </Badge>
            ))}
          </Stack>
        );
      },
    },
    {
      id: 'actions',
      header: intl.formatMessage(messages.columnActions),
      accessor: (row) => (
        <Stack direction="row" gap="100" flexWrap="wrap">
          <Button
            size="xs"
            variant="outline"
            onPress={() =>
              history.push(`${match.url}/${encodeURIComponent(row.key)}`)
            }
          >
            {intl.formatMessage(canManage ? messages.edit : messages.view)}
          </Button>
          {canManage && row.rule && (
            <>
              <Button
                size="xs"
                variant="outline"
                isDisabled={busy}
                onPress={() => void move(row as never, -1)}
              >
                {intl.formatMessage(messages.moveUp)}
              </Button>
              <Button
                size="xs"
                variant="outline"
                isDisabled={busy}
                onPress={() => void move(row as never, 1)}
              >
                {intl.formatMessage(messages.moveDown)}
              </Button>
              <Button
                size="xs"
                variant="outline"
                isDisabled={busy}
                onPress={() => void duplicate(row as never)}
              >
                {intl.formatMessage(messages.duplicate)}
              </Button>
            </>
          )}
          {canManage && (
            <Button
              size="xs"
              variant="outline"
              colorPalette="critical"
              onPress={() => setPending({ kind: 'delete', rule: row })}
            >
              {intl.formatMessage(messages.delete)}
            </Button>
          )}
        </Stack>
      ),
    },
  ];

  const banner = () => {
    if (routing.loading) return null;
    if (mode === 'rules') {
      return (
        <Alert.Root colorPalette="info">
          <Alert.Description>
            {intl.formatMessage(messages.bannerRules)}
          </Alert.Description>
          {canManage && (
            <Alert.Actions>
              <Button
                size="xs"
                variant="outline"
                isDisabled={busy}
                onPress={() => setPending({ kind: 'back' })}
              >
                {intl.formatMessage(messages.switchBack)}
              </Button>
            </Alert.Actions>
          )}
        </Alert.Root>
      );
    }
    return (
      <Alert.Root colorPalette="warning">
        <Alert.Description>
          {intl.formatMessage(
            valid.length === 0
              ? messages.bannerMappingsNoRules
              : messages.bannerMappingsWithRules
          )}
        </Alert.Description>
        {canManage && (
          <Alert.Actions>
            <Button
              size="xs"
              variant="outline"
              isDisabled={busy}
              onPress={() => setPending({ kind: 'convert' })}
            >
              {intl.formatMessage(messages.convert)}
            </Button>
            {valid.length > 0 && (
              <Button
                size="xs"
                variant="solid"
                colorPalette="primary"
                isDisabled={busy}
                onPress={() => setPending({ kind: 'activate' })}
              >
                {intl.formatMessage(messages.activate)}
              </Button>
            )}
          </Alert.Actions>
        )}
      </Alert.Root>
    );
  };

  const dialog = () => {
    if (!pending)
      return { title: '', body: '', destructive: false, disabled: false };
    switch (pending.kind) {
      case 'delete':
        return {
          title: intl.formatMessage(messages.deleteTitle),
          body: intl.formatMessage(messages.deleteBody, {
            name: pending.rule.rule?.name ?? pending.rule.key,
          }),
          destructive: true,
          disabled: false,
        };
      case 'convert':
        return {
          title: intl.formatMessage(messages.convertTitle),
          body:
            mappings.length === 0
              ? intl.formatMessage(messages.convertNothing)
              : intl.formatMessage(messages.convertBody, {
                  count: rulesFromMappings(
                    mappings,
                    () => 'x',
                    () => 'x'
                  ).length,
                }),
          destructive: false,
          disabled: mappings.length === 0,
        };
      case 'activate':
        return {
          title: intl.formatMessage(messages.activateTitle),
          body: intl.formatMessage(messages.activateBody, {
            count: enabledCount,
          }),
          destructive: false,
          disabled: false,
        };
      default:
        return {
          title: intl.formatMessage(messages.switchBackTitle),
          body: intl.formatMessage(messages.switchBackBody),
          destructive: false,
          disabled: false,
        };
    }
  };
  const d = dialog();

  const closeAndRefresh = () => {
    void store.refetch();
    history.push(match.url);
  };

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
          {!loading && !loadError && banner()}
          {!loading && !loadError && rows.length === 0 && (
            <Alert.Root colorPalette="info">
              <Alert.Description>
                {intl.formatMessage(messages.emptyState)}
              </Alert.Description>
            </Alert.Root>
          )}
          {!loading && rows.length > 0 && (
            <Box>
              <DataTable
                columns={columns}
                rows={rows.map((r) => ({ ...r, id: r.id }))}
                allowsPinning={false}
              />
            </Box>
          )}
          {!canManage && (
            <Text fontSize="sm">
              {intl.formatMessage(messages.readOnlyNotice)}
            </Text>
          )}
        </Stack>
        <Switch>
          <Route path={`${match.path}/new`}>
            <RuleEditor onClose={closeAndRefresh} rules={store.rules} />
          </Route>
          <Route path={`${match.path}/:key`}>
            <RuleEditor onClose={closeAndRefresh} rules={store.rules} />
          </Route>
        </Switch>
        <ConfirmationDialog
          title={d.title}
          intent={d.destructive ? 'destructive' : 'default'}
          confirmLabel={intl.formatMessage(
            d.destructive ? messages.delete : messages.confirm
          )}
          cancelLabel={intl.formatMessage(messages.cancel)}
          isOpen={Boolean(pending)}
          isConfirmDisabled={d.disabled}
          onOpenChange={(open) => {
            if (!open) setPending(undefined);
          }}
          onConfirm={() => void confirm()}
          onCancel={() => setPending(undefined)}
        >
          <Text>{d.body}</Text>
        </ConfirmationDialog>
        <Text hidden>{dataLocale}</Text>
      </DefaultPage.Content>
    </DefaultPage.Root>
  );
};

export default RuleList;
