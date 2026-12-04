# Phase 2: listening settings and the Subscription

**Branch:** `feat/listening-settings` · **Depends on:** phase 1 · **Size:** 3–4 days

## Goal

A merchant picks, in the Merchant Center, which message types the connector listens to. The choice is saved
in the Project and applied to the Subscription immediately. A redeploy keeps the merchant's choice instead of
resetting it.

Out of scope: rules (phases 3 and 5). In this phase the connector still sends through mappings. A message
type that has no mapping is acknowledged and ignored, as today.

## The constraints (read before writing code)

1. **Deploys overwrite the Subscription today.** `ensureSubscription` in
   `notification-sender/src/connector/subscription.ts` runs `setMessages` with the hard-coded
   `SUBSCRIPTION_MESSAGES` on every deploy (`postDeploy`). After this phase, postDeploy reads the stored
   settings instead.
2. **Connect owns the destination.** The Pub/Sub topic (or SNS topic) comes from variables Connect injects
   into postDeploy (`notification-sender/src/connector/destination.ts`). The Merchant Center app must **only**
   send `setMessages`. It must never send `changeDestination`, `setChanges` or `setEvents`.
3. **An empty `types` list means "all messages of that resource".** The API reference says: "If no types of
   messages are given, the Subscription will receive all messages for this resource"
   ([Subscriptions](https://docs.commercetools.com/api/projects/subscriptions)). We never want that: the
   connector only handles the catalog's types. When a merchant unticks every type of a resource, **remove the
   resource's entry**; never send `types: []`.
4. **Only catalog types.** The Merchant Center offers only the message types in
   `MESSAGE_TYPES_BY_RESOURCE` (phase 1). A type outside the catalog would reach a connector that cannot fetch
   its resource.
5. **The Subscription may not exist.** Before the first deploy, or after an undeploy, there is no
   Subscription with key `transactional-messaging-subscription`. The page must say so and still let the
   merchant save the settings; the next deploy applies them.
6. **Concurrency.** Two people can save at once, and a deploy can run while someone saves. Use the Custom
   Object's `version` and the Subscription's `version` (optimistic concurrency). On a version conflict,
   reload and tell the user; never silently overwrite.

## The stored object

Add `src/listening/listening.ts` to `packages/notification-rules` (and export it from `index.ts`):

```ts
import { MESSAGE_TYPES_BY_RESOURCE, type SupportedResourceType } from '../catalog/message-types';

export const SETTINGS_CONTAINER = 'transactional-messaging-settings';
export const LISTENING_KEY = 'listening';
export const SUBSCRIPTION_KEY = 'transactional-messaging-subscription';

export type ListeningSettings = {
  schemaVersion: 1;
  /** Never an empty `types` list: an empty list would subscribe to every message of the resource. */
  messages: Array<{ resourceTypeId: SupportedResourceType; types: string[] }>;
};

/** Today's SUBSCRIPTION_MESSAGES, so existing deployments keep listening to the same types. */
export const DEFAULT_LISTENING: ListeningSettings = { schemaVersion: 1, messages: [ /* copy SUBSCRIPTION_MESSAGES */ ] };

/** Validates a stored value. Unknown resource types and message types are reported, not silently dropped. */
export const parseListeningSettings = (value: unknown):
  | { ok: true; settings: ListeningSettings }
  | { ok: false; errors: string[] } => { /* … */ };

/**
 * The value for MessageSubscription: sorted, de-duplicated, resource entries without types removed.
 * Sorting makes the result stable, so comparing it with the live Subscription is a plain deep-equal.
 */
export const toSubscriptionMessages = (settings: ListeningSettings):
  Array<{ resourceTypeId: string; types: string[] }> => { /* … */ };

/** True when the live Subscription delivers exactly the settings' message types. */
export const subscriptionMatches = (
  settings: ListeningSettings,
  live: ReadonlyArray<{ resourceTypeId: string; types?: readonly string[] | null }>
): boolean => { /* compare toSubscriptionMessages(settings) with the normalised live value */ };
```

Run `npm run sync:shared` afterwards.

Tests in `packages/notification-rules/tests/listening.spec.ts`: valid settings parse; unknown resource or type
is an error; `toSubscriptionMessages` sorts, removes duplicates and drops empty entries; `DEFAULT_LISTENING`
equals today's `SUBSCRIPTION_MESSAGES` (copy the list into the test); `subscriptionMatches` is true regardless
of order and false when the live entry has `types: []`.

## Part A: the connector (postDeploy)

### Files

- Change `notification-sender/src/connector/subscription.ts`
- Add `notification-sender/src/connector/listening-store.ts`
- Change `notification-sender/src/connector/post-deploy.ts`
- Tests: `notification-sender/tests/connector/subscription.spec.ts`, new
  `notification-sender/tests/connector/listening-store.spec.ts`

### Steps

1. In `subscription.ts`, delete `SUBSCRIPTION_MESSAGES` and import `SUBSCRIPTION_KEY` from
   `../rules-engine/listening/listening`. Change the signature to take the messages:
   ```ts
   export const ensureSubscription = async (
     apiRoot: ByProjectKeyRequestBuilder,
     destination: Destination,
     messages: NonNullable<SubscriptionDraft['messages']>
   ): Promise<'created' | 'updated'> => { /* same body, using `messages` */ };
   ```
   Note in the doc comment that postDeploy is the **only** caller allowed to change the destination.
2. Create `listening-store.ts`:
   ```ts
   /**
    * Reads the merchant's listening settings. When there are none yet (first deploy, or an upgrade from 2.x),
    * writes DEFAULT_LISTENING so the Merchant Center shows what the Subscription delivers.
    * When the stored value is invalid, returns the defaults and the errors, and does NOT overwrite it:
    * the merchant fixes it in the Merchant Center.
    */
   export const loadListeningSettings = async (apiRoot: ByProjectKeyRequestBuilder): Promise<{
     settings: ListeningSettings;
     source: 'stored' | 'created-default' | 'invalid-stored';
     errors: string[];
   }> => { /* GET customObjects().withContainerAndKey(...); 404 → POST default; other errors throw */ };
   ```
   Detect 404 by `statusCode === 404` on the error, the way `notification-sender/src/templates/template-store.ts`
   does.
3. In `post-deploy.ts`, after `validateProviders` and before `ensureSubscription`:
   ```ts
   const listening = await loadListeningSettings(apiRoot);
   if (listening.source === 'invalid-stored') {
     process.stdout.write(`Listening settings are invalid, using the defaults: ${listening.errors.join('; ')}\n`);
   }
   const outcome = await ensureSubscription(apiRoot, destination, toSubscriptionMessages(listening.settings));
   process.stdout.write(`Subscription ${outcome} (${listening.source} listening settings).\n`);
   ```
   Create the API root once (`createApiRoot()`) and pass it to both.
4. Tests:
   - `listening-store.spec.ts`: stored valid → `stored`; 404 → writes default and returns `created-default`;
     invalid stored → defaults, `invalid-stored`, no write; a 500 → throws (the deploy must fail, not
     silently fall back).
   - `subscription.spec.ts`: update the existing tests to pass `messages`; assert `setMessages` receives
     exactly what was passed.
5. Scopes: none to add. The connector already has `manage_key_value_documents` and `manage_subscriptions`
   (`connect.yaml`, `inheritAs.apiClient.scopes`).

## Part B: the Merchant Center Listening page

### Files

```text
notification-manager/
  custom-application-config.mjs                       (scope + submenu link)
  src/routes.tsx                                       (route)
  src/hooks/use-subscription/get-subscription.ctp.graphql
  src/hooks/use-subscription/update-subscription-messages.ctp.graphql
  src/hooks/use-subscription/use-subscription.ts
  src/hooks/use-listening-settings.ts
  src/components/listening/listening-page.tsx
  src/components/listening/message-type-picker.tsx
  src/components/listening/listening-helpers.ts
  src/components/listening/listening-helpers.spec.ts
  src/components/listening/messages.ts
```

### Steps

1. **Scopes.** In `custom-application-config.mjs`, add `'manage_subscriptions'` to `oAuthScopes.manage`. There
   is no separate view scope for Subscriptions in the visualizer app either; the visualizer reads and writes
   Subscriptions with `manage_subscriptions` only. Consequence: a user with only the View permission cannot
   read the Subscription. The page then shows the saved settings read-only and a note "Subscription status is
   visible to users with the Manage permission". Test this with a View-only user in phase 6.
2. **Submenu.** Add `{ uriPath: 'listening', defaultLabel: 'Listening', labelAllLocales: [], permissions:
   [PERMISSIONS.View] }` to `submenuLinks`, and the route in `src/routes.tsx` (copy the pattern of the
   `mappings` route).
3. **GraphQL.** Copy and trim from the visualizer
   ([`src/hooks/use-subscriptions-connector/`](https://github.com/commercetools/visualizer/blob/main/visualizer/src/hooks/use-subscriptions-connector): `fetch.graphql`, `update.graphql` and
   `fragments/subscription-fragment.graphql`, in the public `commercetools/visualizer` repository, MIT). We need only:
   ```graphql
   query GetSubscription($key: String!) {
     subscription(key: $key) {
       id
       key
       version
       messages { resourceTypeId types }
       destination { type }
     }
   }
   ```
   ```graphql
   mutation UpdateSubscriptionMessages($id: String!, $version: Long!, $messages: [MessageSubscriptionInput!]!) {
     updateSubscription(id: $id, version: $version, actions: [{ setMessages: { messages: $messages } }]) {
       id
       version
       messages { resourceTypeId types }
     }
   }
   ```
   Check both against `src/types/generated/ctp.ts` (search for `TSetSubscriptionMessages` and
   `TMessageSubscriptionInput`). Use `context: { target: GRAPHQL_TARGETS.COMMERCETOOLS_PLATFORM }` as
   `src/hooks/use-custom-object-connector/use-custom-object-connector.ts` does. Strip `__typename` from
   `messages` before comparing or sending.
4. **Hooks.**
   - `useSubscription()` returns `{ subscription?: { id; version; messages }, notFound: boolean, forbidden:
     boolean, loading, error, refetch, updateMessages(messages) }`. A `null` result is `notFound`; an
     `insufficient_scope` error is `forbidden`.
   - `useListeningSettings()` reads `transactional-messaging-settings` / `listening` with the existing custom
     object connector, parses it with `parseListeningSettings`, and falls back to `DEFAULT_LISTENING` when it
     does not exist. It exposes `save(settings, version?)`. Pass `version` in the Custom Object draft when the
     object exists, so a concurrent change fails with a conflict instead of being overwritten.
5. **Helpers** (`listening-helpers.ts`, unit-tested):
   - `toggleType(settings, resourceTypeId, type)`, `toggleResource(settings, resourceTypeId, on)`: "all" means
     **every catalog type listed explicitly**, never `types: []`. Unticking the last type removes the entry.
   - `messageTypeLabel(type, resourceTypeId)`: copy the label logic of `messageEntries()` from the visualizer's
     `subscription-messages-form.tsx` (split camel case; strip the resource prefix only when every type of the
     resource has it).
   - `diff(settings, live)`: lists types added and removed, for the "out of sync" banner.
6. **Page** (`listening-page.tsx`), using Nimbus like the rest of the app:
   - Header: "Listening", one sentence: "Choose which commercetools messages the connector receives. Changes
     apply to the Subscription immediately."
   - Status `Alert` at the top, one of:
     - **In sync** (`subscriptionMatches` true): no alert, or a small success text.
     - **Out of sync**: "The Subscription delivers different messages than saved here" + the diff + a button
       "Apply saved settings to the Subscription".
     - **No Subscription**: "The connector is not deployed in this Project. Your selection is saved and applied
       on the next deployment."
     - **Forbidden**: see step 1.
   - One section per supported resource type (`Accordion` or `Card`), with an "All" `Checkbox` and a grid of
     `Checkbox`es (`message-type-picker.tsx`). Types that have a dedicated data profile
     (`PROFILE_BY_MESSAGE_TYPE`) get a small badge "Has its own template variables".
   - Footer: "Save" (disabled when nothing changed or the user lacks Manage), "Revert".
7. **Save flow** (in the page, not the hook, so the steps and messages are visible in one place):
   1. Save the Custom Object with its version. On a version conflict: reload, show "Someone else changed the
      listening settings. Review and save again." Stop.
   2. If the Subscription exists, call `updateMessages(toSubscriptionMessages(settings))` with the
      Subscription's version. On `ConcurrentModification`: refetch the Subscription once and retry once.
   3. If step 2 fails for any other reason: the settings are saved but not applied. Show the error and the
      "Apply saved settings" button (the out-of-sync banner covers this after refetch).
   4. On success: notification "Listening settings saved and applied."
   Never send any update action other than `setMessages`.
8. **Texts** in `messages.ts`, then `npm run extract-intl`.
9. **Tests**
   - `listening-helpers.spec.ts`: toggling, "all", unticking the last type removes the entry, labels, diff.
   - A component test for the page with mocked hooks (look at existing tests that use
     `src/test-utils/index.tsx`): renders the three banner states; Save calls the settings save and then
     `updateMessages` with the expected array; a failing `updateMessages` shows the error and keeps the
     settings saved.

## Acceptance criteria

- [ ] First deploy of this version on a Project without settings creates `transactional-messaging-settings/
      listening` with today's message types, and the Subscription is unchanged compared with 2.x.
- [ ] Unticking `OrderShipmentStateChanged` and saving removes it from the Subscription within seconds
      (check in the Merchant Center under Developer settings, or with the Subscriptions API).
- [ ] Redeploying the connector keeps the merchant's selection.
- [ ] The app never sends `types: []` and never changes the destination (assert in tests).
- [ ] Without a Subscription the page says so and saving still works.
- [ ] All checks in the README "Before every push" pass.

## Rollback

Revert the pull request and redeploy: postDeploy writes the hard-coded list again. The settings Custom Object
is left behind and harmless; delete it with the Custom Objects API if you want a clean Project.
