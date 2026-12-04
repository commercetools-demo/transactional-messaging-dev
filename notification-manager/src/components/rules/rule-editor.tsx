import { useMemo, useState, type FC } from 'react';
import { useIntl } from 'react-intl';
import { useHistory, useParams } from 'react-router-dom';
import { useApplicationContext } from '@commercetools-frontend/application-shell-connectors';
import { useIsAuthorized } from '@commercetools-frontend/permissions';
import { useShowNotification } from '@commercetools-frontend/actions-global';
import {
  DOMAINS,
  NOTIFICATION_KINDS_SIDE,
} from '@commercetools-frontend/constants';
import {
  Alert,
  Button,
  Checkbox,
  ModalPage,
  ComboBox,
  Select,
  Stack,
  Switch as ToggleSwitch,
  Text,
  TextInput,
} from '@commercetools/nimbus';
import { ConditionBuilder } from '../../shared/rule-builder';
import {
  MESSAGE_TYPES_BY_RESOURCE,
  SUPPORTED_RESOURCE_TYPES,
  fieldsFor,
  parseNotificationRule,
  templateFitsTrigger,
  validateCondition,
  type NotificationRule,
  type StoredRule,
  type SupportedResourceType,
} from '../../shared/rules-engine';
import { PERMISSIONS } from '../../constants';
import { useTemplates } from '../../hooks/use-templates';
import {
  useRuleWriter,
  newRuleKey,
  type StoredRuleObject,
} from '../../hooks/use-rules';
import { useOrderStates } from '../../hooks/use-order-states';
import { useRoutingSettings } from '../../hooks/use-routing-settings';
import { useApplyListening } from '../../hooks/use-apply-listening';
import messages from './messages';
import { TestPanel } from './test-panel';
import type { TestResult } from './test-helpers';
import {
  emptyRule,
  isListeningTo,
  nextPriority,
  sortRules,
  withTriggerTypes,
} from './rule-helpers';

type Props = { rules: readonly StoredRuleObject[]; onClose: () => void };

const RESOURCE_LABEL = {
  order: messages.resourceOrder,
  customer: messages.resourceCustomer,
  'customer-password-token': messages.resourceToken,
} as const;

const RuleEditor: FC<Props> = ({ rules, onClose }) => {
  const intl = useIntl();
  const history = useHistory();
  const showNotification = useShowNotification();
  const { key: routeKey } = useParams<{ key?: string }>();
  const canManage = useIsAuthorized({
    demandedPermissions: [PERMISSIONS.Manage],
  });
  const dataLocale = useApplicationContext(
    (context) => context.dataLocale ?? ''
  );
  const { templates } = useTemplates();
  const { options: stateOptions } = useOrderStates(dataLocale);
  const routing = useRoutingSettings();
  const listeningApi = useApplyListening();
  const writer = useRuleWriter();

  const isNew = routeKey === undefined || routeKey === 'new';
  const existing = isNew
    ? undefined
    : rules.find((r) => r.key === decodeURIComponent(routeKey));
  const key = useMemo(
    () => (isNew ? newRuleKey() : decodeURIComponent(routeKey!)),
    [isNew, routeKey]
  );

  const stored = rules.filter(
    (r): r is StoredRuleObject & { rule: NotificationRule } => Boolean(r.rule)
  );
  const [draft, setDraft] = useState<NotificationRule | undefined>(() => {
    if (existing?.rule) return existing.rule;
    if (!isNew) return undefined;
    return {
      ...emptyRule(() => crypto.randomUUID()),
      priority: nextPriority(stored),
    };
  });
  const [alsoListen, setAlsoListen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const [testResult, setTestResult] = useState<TestResult | undefined>();

  const readOnly = !canManage;
  const title = intl.formatMessage(
    isNew ? messages.editorTitleNew : messages.editorTitleEdit
  );

  const frame = (children: React.ReactNode) => (
    <ModalPage.Root isOpen onClose={onClose}>
      <ModalPage.TopBar
        previousPathLabel={intl.formatMessage(messages.close)}
        currentPathLabel={title}
      />
      <ModalPage.Header>
        <ModalPage.Title>{title}</ModalPage.Title>
      </ModalPage.Header>
      <ModalPage.Content>{children}</ModalPage.Content>
    </ModalPage.Root>
  );

  if (!draft) {
    return frame(
      <Alert.Root colorPalette="warning">
        <Alert.Description>
          {intl.formatMessage(messages.notFound)}
        </Alert.Description>
      </Alert.Root>
    );
  }

  const set = (patch: Partial<NotificationRule>) =>
    setDraft({ ...draft, ...patch });
  const { trigger } = draft;
  const fields = fieldsFor(trigger);
  const allTypes = MESSAGE_TYPES_BY_RESOURCE[trigger.resourceTypeId];
  const notListening = trigger.messageTypes.filter(
    (type) =>
      !isListeningTo(listeningApi.listening, trigger.resourceTypeId, type)
  );

  const fitting = templates.filter((t) =>
    templateFitsTrigger(t.template.notification, trigger)
  );
  const hidden = templates.length - fitting.length;

  const setAction = (
    channel: 'email' | 'sms',
    templateKey: string | undefined
  ) => {
    const others = draft.actions.filter((a) => a.channel !== channel);
    set({
      actions: templateKey ? [...others, { channel, templateKey }] : others,
    });
  };
  const templateOf = (channel: 'email' | 'sms') =>
    draft.actions.find((a) => a.channel === channel)?.templateKey;

  const changeResource = (resourceTypeId: SupportedResourceType) => {
    const first = MESSAGE_TYPES_BY_RESOURCE[resourceTypeId][0];
    // A condition on the old resource's fields would not validate, so start over; templates are re-picked too.
    setDraft({
      ...draft,
      trigger: { resourceTypeId, messageTypes: [first] },
      condition: { ...draft.condition, conditions: [] },
      actions: [],
    });
  };

  const save = async () => {
    const parsed = parseNotificationRule(draft);
    if (!parsed.ok) {
      setProblems(parsed.errors);
      return;
    }
    setProblems([]);
    setSaving(true);
    try {
      await writer.save(key, draft, existing?.version);
      if (alsoListen && notListening.length > 0) {
        await listeningApi.apply(
          withTriggerTypes(listeningApi.listening, trigger)
        );
      }
      showNotification({
        kind: NOTIFICATION_KINDS_SIDE.success,
        domain: DOMAINS.SIDE,
        text: intl.formatMessage(messages.saved),
      });
      onClose();
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error);
      setProblems([
        /concurrent|version/i.test(text)
          ? intl.formatMessage(messages.conflict)
          : intl.formatMessage(messages.saveError, { message: text }),
      ]);
    } finally {
      setSaving(false);
    }
  };

  const draftStored: StoredRule = { key, rule: draft };
  const others: StoredRule[] = sortRules(
    stored.map((r) => ({ key: r.key, rule: r.rule }))
  );
  const conditionErrors = validateCondition(draft.condition, fields);
  const templateSelect = (channel: 'email' | 'sms') => (
    <Select.Root
      aria-label={intl.formatMessage(messages.templateFor, {
        channel: intl.formatMessage(
          channel === 'email' ? messages.channelEmail : messages.channelSms
        ),
      })}
      selectedKey={templateOf(channel) ?? null}
      onSelectionChange={(k: unknown) =>
        setAction(channel, k ? String(k) : undefined)
      }
      isDisabled={readOnly}
    >
      <Select.Options>
        {fitting
          .filter((t) => t.template.channel === channel)
          .map((t) => (
            <Select.Option key={t.key} id={t.key}>
              {t.template.name}
            </Select.Option>
          ))}
      </Select.Options>
    </Select.Root>
  );

  return frame(
    <Stack direction="column" gap="600">
      {readOnly && <Text>{intl.formatMessage(messages.readOnlyNotice)}</Text>}
      {routing.settings.mode === 'mappings' && (
        <Alert.Root colorPalette="info">
          <Alert.Description>
            {intl.formatMessage(messages.mappingsModeNote)}
          </Alert.Description>
        </Alert.Root>
      )}
      {problems.length > 0 && (
        <Alert.Root colorPalette="critical">
          <Alert.Title>
            {intl.formatMessage(messages.problemsTitle)}
          </Alert.Title>
          <Alert.Description>{problems.join(' · ')}</Alert.Description>
        </Alert.Root>
      )}

      <Stack direction="column" gap="300">
        <Text fontWeight="bold">{intl.formatMessage(messages.nameLabel)}</Text>
        <TextInput
          aria-label={intl.formatMessage(messages.nameLabel)}
          value={draft.name}
          onChange={(name: string) => set({ name })}
          isReadOnly={readOnly}
        />
        <Text fontWeight="bold">
          {intl.formatMessage(messages.descriptionLabel)}
        </Text>
        <TextInput
          aria-label={intl.formatMessage(messages.descriptionLabel)}
          value={draft.description ?? ''}
          onChange={(description: string) =>
            set({ description: description || undefined })
          }
          isReadOnly={readOnly}
        />
        <ToggleSwitch
          isSelected={draft.enabled}
          onChange={(enabled: boolean) => set({ enabled })}
          isDisabled={readOnly}
        >
          {intl.formatMessage(messages.enabledLabel)}
        </ToggleSwitch>
        <Text fontWeight="bold">
          {intl.formatMessage(messages.priorityLabel)}
        </Text>
        <Text fontSize="sm">{intl.formatMessage(messages.priorityHint)}</Text>
        <TextInput
          aria-label={intl.formatMessage(messages.priorityLabel)}
          inputMode="numeric"
          value={String(draft.priority)}
          onChange={(v: string) =>
            set({
              priority:
                v.trim() === '' || Number.isNaN(Number(v))
                  ? Number.NaN
                  : Math.trunc(Number(v)),
            })
          }
          isReadOnly={readOnly}
        />
      </Stack>

      <Stack direction="column" gap="300">
        <Text fontWeight="bold">{intl.formatMessage(messages.whenTitle)}</Text>
        <Select.Root
          aria-label={intl.formatMessage(messages.resourceLabel)}
          selectedKey={trigger.resourceTypeId}
          onSelectionChange={(k: unknown) =>
            k &&
            k !== trigger.resourceTypeId &&
            changeResource(String(k) as SupportedResourceType)
          }
          isDisabled={readOnly}
        >
          <Select.Options>
            {SUPPORTED_RESOURCE_TYPES.map((r) => (
              <Select.Option key={r} id={r}>
                {intl.formatMessage(RESOURCE_LABEL[r])}
              </Select.Option>
            ))}
          </Select.Options>
        </Select.Root>
        <ComboBox.Root
          aria-label={intl.formatMessage(messages.messageTypesLabel)}
          items={allTypes.map((t) => ({ id: t, name: t }))}
          selectionMode="multiple"
          selectedKeys={trigger.messageTypes}
          onSelectionChange={(keys: unknown) =>
            set({
              trigger: {
                ...trigger,
                messageTypes: Array.from(keys as Iterable<string>).map(String),
              },
            })
          }
          isReadOnly={readOnly}
          isDisabled={readOnly}
        >
          <ComboBox.Trigger />
          <ComboBox.Popover>
            <ComboBox.ListBox>
              {(item: { id: string; name: string }) => (
                <ComboBox.Option id={item.id}>{item.name}</ComboBox.Option>
              )}
            </ComboBox.ListBox>
          </ComboBox.Popover>
        </ComboBox.Root>
        {notListening.length > 0 && !listeningApi.loading && (
          <Alert.Root colorPalette="warning">
            <Alert.Description>
              {intl.formatMessage(messages.notListeningWarning, {
                types: notListening.join(', '),
              })}
            </Alert.Description>
            {canManage && (
              <Checkbox isSelected={alsoListen} onChange={setAlsoListen}>
                {intl.formatMessage(messages.alsoListen)}
              </Checkbox>
            )}
          </Alert.Root>
        )}
      </Stack>

      <Stack direction="column" gap="300">
        <Text fontWeight="bold">{intl.formatMessage(messages.ifTitle)}</Text>
        <Text fontSize="sm">{intl.formatMessage(messages.ifHelp)}</Text>
        <ConditionBuilder
          value={draft.condition}
          onChange={(condition) => set({ condition })}
          fields={fields}
          enumOptions={{ 'order-states': stateOptions }}
          errors={conditionErrors}
          trace={testResult?.traceOf(key)}
          isReadOnly={readOnly}
        />
      </Stack>

      <Stack direction="column" gap="300">
        <Text fontWeight="bold">{intl.formatMessage(messages.thenTitle)}</Text>
        {(['email', 'sms'] as const).map((channel) => (
          <Stack key={channel} direction="column" gap="100">
            <Text>
              {intl.formatMessage(messages.templateFor, {
                channel: intl.formatMessage(
                  channel === 'email'
                    ? messages.channelEmail
                    : messages.channelSms
                ),
              })}
            </Text>
            {templateSelect(channel)}
          </Stack>
        ))}
        {fitting.length === 0 && (
          <Text fontSize="sm">{intl.formatMessage(messages.noTemplates)}</Text>
        )}
        {hidden > 0 && (
          <Text fontSize="sm">
            {intl.formatMessage(messages.hiddenTemplates, { count: hidden })}
          </Text>
        )}
      </Stack>

      <TestPanel draft={draftStored} others={others} onResult={setTestResult} />

      <Stack direction="row" gap="200">
        {canManage && (
          <Button
            variant="solid"
            colorPalette="primary"
            isDisabled={saving}
            onPress={() => void save()}
          >
            {intl.formatMessage(messages.save)}
          </Button>
        )}
        <Button
          variant="outline"
          onPress={() => {
            history.goBack();
            onClose();
          }}
        >
          {intl.formatMessage(messages.close)}
        </Button>
      </Stack>
    </Stack>
  );
};

export default RuleEditor;
