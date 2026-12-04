import { useEffect, useState, type FC } from 'react';
import { useIntl } from 'react-intl';
import { useIsAuthorized } from '@commercetools-frontend/permissions';
import { useShowNotification } from '@commercetools-frontend/actions-global';
import {
  DOMAINS,
  NOTIFICATION_KINDS_SIDE,
} from '@commercetools-frontend/constants';
import {
  Alert,
  Button,
  DefaultPage,
  LoadingSpinner,
  Stack,
} from '@commercetools/nimbus';
import { PERMISSIONS } from '../../constants';
import { useListeningSettings } from '../../hooks/use-listening-settings';
import { useSubscription } from '../../hooks/use-subscription/use-subscription';
import { getErrorMessage } from '../../helpers';
import {
  subscriptionMatches,
  toSubscriptionMessages,
  type ListeningSettings,
  type SupportedResourceType,
} from '../../shared/rules-engine';
import MessageTypePicker from './message-type-picker';
import { diff, toggleResource, toggleType } from './listening-helpers';
import messages from './messages';

const CONFLICT_PATTERN = /concurrent|version/i;
const RESOURCES: SupportedResourceType[] = [
  'order',
  'customer',
  'customer-password-token',
];

const errorText = (error: unknown): string =>
  error instanceof Error
    ? error.message
    : typeof error === 'string'
    ? error
    : JSON.stringify(error);

const ListeningPage: FC = () => {
  const intl = useIntl();
  const canManage = useIsAuthorized({
    demandedPermissions: [PERMISSIONS.Manage],
  });
  const showNotification = useShowNotification();
  const stored = useListeningSettings();
  const live = useSubscription();
  const [draft, setDraft] = useState<ListeningSettings | undefined>();
  const [busy, setBusy] = useState(false);

  // Reset the draft whenever the saved settings change (after a save or a refetch).
  const storedJson = JSON.stringify(stored.settings);
  useEffect(() => setDraft(undefined), [storedJson]);
  const current = draft ?? stored.settings;
  const dirty = draft !== undefined && JSON.stringify(draft) !== storedJson;

  const notify = (kind: 'success' | 'error', text: string) =>
    showNotification({
      kind:
        kind === 'success'
          ? NOTIFICATION_KINDS_SIDE.success
          : NOTIFICATION_KINDS_SIDE.error,
      domain: DOMAINS.SIDE,
      text,
    });

  /** Applies the saved settings to the Subscription; retries once on a version conflict. Only setMessages is sent. */
  const applyToSubscription = async (
    settings: ListeningSettings,
    target = live.subscription
  ) => {
    if (!target) return;
    const wanted = toSubscriptionMessages(settings);
    try {
      await live.updateMessages(target, wanted);
    } catch (error) {
      if (!CONFLICT_PATTERN.test(errorText(error))) throw error;
      const fresh = (await live.refetch()).data?.subscription;
      if (!fresh) throw error;
      await live.updateMessages(
        { id: fresh.id, version: fresh.version },
        wanted
      );
    }
  };

  const handleSave = async () => {
    if (!draft) return;
    setBusy(true);
    try {
      try {
        await stored.save(draft);
      } catch (error) {
        const text = errorText(error);
        if (CONFLICT_PATTERN.test(text)) {
          await stored.refetch();
          notify('error', intl.formatMessage(messages.conflict));
        } else {
          notify(
            'error',
            intl.formatMessage(messages.saveError, { message: text })
          );
        }
        return;
      }
      try {
        await applyToSubscription(draft);
        notify('success', intl.formatMessage(messages.saved));
      } catch (error) {
        // Saved but not applied: the out-of-sync banner and its button cover this after the refetch.
        notify(
          'error',
          intl.formatMessage(messages.savedNotApplied, {
            message: errorText(error),
          })
        );
      }
      await Promise.all([stored.refetch(), live.refetch()]);
    } finally {
      setBusy(false);
    }
  };

  const handleApply = async () => {
    setBusy(true);
    try {
      await applyToSubscription(stored.settings);
      notify('success', intl.formatMessage(messages.applied));
      await live.refetch();
    } catch (error) {
      notify(
        'error',
        intl.formatMessage(messages.savedNotApplied, {
          message: errorText(error),
        })
      );
    } finally {
      setBusy(false);
    }
  };

  const status = () => {
    if (live.loading) return null;
    if (live.forbidden)
      return (
        <Alert.Root colorPalette="info">
          <Alert.Description>
            {intl.formatMessage(messages.forbidden)}
          </Alert.Description>
        </Alert.Root>
      );
    if (live.error)
      return (
        <Alert.Root colorPalette="critical">
          <Alert.Description>{getErrorMessage(live.error)}</Alert.Description>
        </Alert.Root>
      );
    if (live.notFound)
      return (
        <Alert.Root colorPalette="info">
          <Alert.Description>
            {intl.formatMessage(messages.noSubscription)}
          </Alert.Description>
        </Alert.Root>
      );
    if (!live.subscription) return null;
    if (subscriptionMatches(stored.settings, live.subscription.messages))
      return (
        <Alert.Root colorPalette="positive">
          <Alert.Description>
            {intl.formatMessage(messages.inSync)}
          </Alert.Description>
        </Alert.Root>
      );
    const changes = diff(stored.settings, live.subscription.messages);
    const none = intl.formatMessage(messages.none);
    return (
      <Alert.Root colorPalette="warning">
        <Alert.Description>
          {intl.formatMessage(messages.outOfSync, {
            added: changes.added.join(', ') || none,
            removed: changes.removed.join(', ') || none,
          })}
        </Alert.Description>
        {canManage && (
          <Button size="xs" onPress={handleApply} isDisabled={busy || dirty}>
            {intl.formatMessage(messages.apply)}
          </Button>
        )}
      </Alert.Root>
    );
  };

  const titles: Record<SupportedResourceType, string> = {
    order: intl.formatMessage(messages.resourceOrder),
    customer: intl.formatMessage(messages.resourceCustomer),
    'customer-password-token': intl.formatMessage(
      messages.resourcePasswordToken
    ),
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
            <Stack direction="row" gap="200">
              <Button
                variant="outline"
                onPress={() => setDraft(undefined)}
                isDisabled={!dirty || busy}
              >
                {intl.formatMessage(messages.revert)}
              </Button>
              <Button
                variant="solid"
                colorPalette="primary"
                onPress={handleSave}
                isDisabled={!dirty || busy}
              >
                {intl.formatMessage(messages.save)}
              </Button>
            </Stack>
          )}
        </DefaultPage.Actions>
      </DefaultPage.Header>
      <DefaultPage.Content>
        {stored.loading ? (
          <Stack alignItems="center">
            <LoadingSpinner />
          </Stack>
        ) : (
          <Stack direction="column" gap="500">
            {stored.error && (
              <Alert.Root colorPalette="critical">
                <Alert.Description>
                  {getErrorMessage(stored.error)}
                </Alert.Description>
              </Alert.Root>
            )}
            {stored.invalidErrors.length > 0 && (
              <Alert.Root colorPalette="warning">
                <Alert.Description>
                  {intl.formatMessage(messages.invalidStored, {
                    errors: stored.invalidErrors.join('; '),
                  })}
                </Alert.Description>
              </Alert.Root>
            )}
            {status()}
            {RESOURCES.map((resource) => (
              <MessageTypePicker
                key={resource}
                resource={resource}
                title={titles[resource]}
                settings={current}
                disabled={!canManage || busy}
                onToggleType={(type) =>
                  setDraft(toggleType(current, resource, type))
                }
                onToggleAll={(on) =>
                  setDraft(toggleResource(current, resource, on))
                }
              />
            ))}
          </Stack>
        )}
      </DefaultPage.Content>
    </DefaultPage.Root>
  );
};

export default ListeningPage;
