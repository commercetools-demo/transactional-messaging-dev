# Phase 3: the connector evaluates rules

**Branch:** `feat/sender-rules` · **Depends on:** phase 1 (phase 2 is not required, but merge it first if it is
ready, because both touch the connector) · **Size:** 4–5 days

## Goal

The connector can send based on **rules** stored in the Project instead of mappings:

1. any message type in the catalog (phase 1) is handled, not only the nine with a hard-coded handler;
2. for each message, the rules are evaluated with the shared evaluator and the selected actions are sent;
3. existing deployments keep working unchanged until the merchant switches to rules.

Out of scope: the Merchant Center rules pages (phase 5). In this phase, rules can be created only with the
Custom Objects API or a test script, which is enough to test the connector end to end.

## Design decisions in this phase

### An explicit routing mode

The connector runs in one of two modes, stored in the Project:

```ts
// packages/notification-rules/src/settings/routing.ts  (new, exported from index.ts)
export const ROUTING_KEY = 'routing';   // in SETTINGS_CONTAINER ('transactional-messaging-settings')
export type RoutingSettings = { schemaVersion: 1; mode: 'mappings' | 'rules' };
export const DEFAULT_ROUTING: RoutingSettings = { schemaVersion: 1, mode: 'mappings' };
export const parseRoutingSettings = (value: unknown): RoutingSettings | undefined => { /* … */ };
```

- No object, or an invalid one → `mappings` (today's behaviour).
- `mode: 'rules'` → mappings are ignored.

Why explicit instead of "rules mode as soon as one rule exists": with the implicit version, a merchant who
creates a first test rule would silently stop every mapping-based notification. The Merchant Center switches
the mode only through "Convert mappings to rules" (phase 5), which creates the equivalent rules first.

### Load, evaluate, then build

Building template data can have **side effects**: `handleCustomerCreated` mints an email verification token
(`createTokenForVerification`), and `handleCustomerPasswordTokenCreated` may mint a password token. In rules
mode, the connector therefore:

1. **loads** the resources (order, customer, states) without side effects;
2. builds the **rule context** and **selects** actions;
3. only if at least one action was selected, **builds the template data** (and mints tokens if needed).

In mappings mode the order stays as it is today.

### One email and one SMS per message

With first-match per channel (decision D2) at most one email and one SMS are sent per message. The Resend
idempotency key stays `<messageId>-email` (`notification-sender/src/providers/resend.email-provider.ts`), which
also means a redelivery after the merchant edited a rule cannot send a second, different email. If D2 changes
to "all match", the key must include the rule key; add that to this plan then.

### SMS consent is not a rule

`hasSmsConsent` (`notification-sender/src/notifications/consent.ts`) is checked for every SMS, whatever the
rules say. A merchant can *also* test `recipient.smsConsent` in a condition (to fall back to email), but cannot
switch the legal check off with a rule.

## Files

```text
packages/notification-rules/src/settings/routing.ts        new (then npm run sync:shared)
notification-sender/src/settings/settings-store.ts         new: loadRoutingSettings()
notification-sender/src/rules/rule-store.ts                new: loadRules()
notification-sender/src/subjects/load-subject.ts           new: fetch resources for any catalog message
notification-sender/src/subjects/state-keys.ts             new: state id → key, cached per message
notification-sender/src/notifications/build-data.ts        new: template data per data profile
notification-sender/src/notifications/template-data.ts     change: generic builders, superset contract
notification-sender/src/notifications/dispatch.ts          change: send by template key
notification-sender/src/notifications/rule-dispatch.ts     new: rules mode
notification-sender/src/controllers/event.controller.ts    change: choose the mode
notification-sender/src/templates/notification-template.ts change: `notification` holds a DataProfile
notification-sender/src/notifications/samples.ts           change: samples for the generic profiles
notification-manager/src/…                                  compile fixes only (step 9)
```

## Steps

### 1. Routing settings

1. Add `routing.ts` to the package as above, with tests in
   `packages/notification-rules/tests/routing.spec.ts` (valid, invalid, missing fields). Run
   `npm run sync:shared`.
2. Create `notification-sender/src/settings/settings-store.ts`:
   ```ts
   /** Reads the routing mode once per message. Missing (404) or invalid → DEFAULT_ROUTING. Other errors throw. */
   export const loadRoutingSettings = async (): Promise<RoutingSettings> => { /* … */ };
   ```
   A thrown error reaches the controller's `catch`, which classifies it (a 5xx or network error is
   transient, so the message is redelivered). Test 404, invalid, valid and a 500.

### 2. Loading rules

Create `notification-sender/src/rules/rule-store.ts`, modelled on
`notification-sender/src/mappings/mapping-store.ts`:

```ts
export type LoadedRules = { rules: StoredRule[]; invalidKeys: string[] };

/**
 * All rules in RULES_CONTAINER, parsed. Invalid ones are skipped and logged by key with their error list
 * (errors name fields and codes, never customer data).
 */
export const loadRules = async (): Promise<LoadedRules> => { /* one page, limit 500 */ };
```

Log a warning when the container holds 500 objects (the page limit), because more rules would be ignored.
Tests: like `tests/mappings/mapping-store.spec.ts`.

### 3. Loading the subject of a message

`notification-sender/src/subjects/load-subject.ts`:

```ts
export type MessageSubject = {
  resourceTypeId: SupportedResourceType;
  order?: Order;
  customer?: Customer;
  /** State id → key for every State the message or the order references. */
  stateKeys: Record<string, string>;
};

/**
 * Fetches what a catalog message is about. No side effects (never mints tokens).
 * Returns undefined when the resource no longer exists (404): there is nothing to send.
 */
export const loadMessageSubject = async (message: Message): Promise<MessageSubject | undefined> => { /* … */ };
```

| Resource type | Fetch | Notes |
|---|---|---|
| `order` | `getOrderById(message.resource.id)`, then `getCustomerFromOrder(order)` | After phase 0, a guest order has `customer: undefined` |
| `customer` | `getCustomerById(message.resource.id)` | |
| `customer-password-token` | `getCustomerById(message.customerId)` | The message's `resource` is the token, not the customer; see the existing `handleCustomerPasswordTokenCreated` |

State keys (`subjects/state-keys.ts`): collect the ids from `order.state`, and for `OrderStateTransition` from
`message.state` and `message.oldState`. Fetch each once with `getStateById` (`notification-sender/src/ctp/state.ts`)
and map id → `key`. A State without a key maps to nothing; the condition then sees a missing value.
`view_states` is already in the connector's scopes.

Use the existing `ctp/*` functions; do not add new API calls elsewhere. Tests mock `ctp/order`, `ctp/customer`
and `ctp/state` the way `tests/controllers/event.controller.spec.ts` does.

### 4. Template data per data profile

1. In `notification-sender/src/notifications/template-data.ts` add the two generic builders:
   ```ts
   /** Variables every order message has. Equal to today's order confirmation data, plus messageType. */
   export const buildOrderEventData = (input: OrderInput & { messageType: string }): BuiltData => { /* … */ };
   /** Variables every customer message has. */
   export const buildCustomerEventData = (input: Shared & { customer: Customer; messageType: string }): BuiltData => { /* … */ };
   ```
2. **Superset contract.** Change every dedicated order builder (`buildOrderStateChangeData`,
   `buildShipmentStateChangeData`, `buildOrderRefundData`, `buildOrderConfirmationData`) to start from
   `buildOrderEventData(...).templateData` and spread its own fields over it, and the two customer builders
   from `buildCustomerEventData`. Dedicated fields win on a name clash (for example `orderLineItems` in the
   refund data is the returned items only). This is purely additive for existing templates: they get more
   variables, never fewer or different ones. Add a test per builder asserting that every key of the generic
   data is present.
3. `notification-sender/src/notifications/build-data.ts`:
   ```ts
   /**
    * Builds the template data for a message whose subject is loaded. May mint tokens for the two customer
    * token profiles, exactly as the handlers do today. Returns the NotificationContext the dispatcher uses.
    */
   export const buildNotificationContext = async (
     message: Message,
     subject: MessageSubject,
     languages: string[]
   ): Promise<NotificationContext | undefined> => { /* … */ };
   ```
   Implement it by **reusing the existing handlers** for the nine message types that have one (they already
   return a `NotificationContext`), and the generic builders for every other catalog type. To avoid fetching
   twice, refactor each handler into two functions: `load…` (fetch, no side effects) and `build…(message,
   loaded, languages)`. Keep the old exported handler names as thin wrappers so the mappings path and its tests
   do not change.
4. `NotificationContext.notification` becomes a `DataProfile` (not only a `NotificationKey`). Update the type in
   `notification-sender/src/notifications/context.ts`.

### 5. Templates accept every data profile

In `notification-sender/src/templates/notification-template.ts`, the `notification` field accepts every
`DATA_PROFILES` value (use an `isDataProfile` guard from the package). Existing templates parse as before.
Import `TEMPLATE_KEY_PATTERN` from the package (phase 1 moved it there).

In `notification-sender/src/notifications/samples.ts` add samples for `order-event` (use an
`OrderPaymentStateChanged` message on the existing sample order) and `customer-event` (a `CustomerFirstNameSet`
message on the sample customer, or any customer message in the catalog). The Merchant Center preview and
variable list read these samples.

### 6. Sending by template key

In `notification-sender/src/notifications/dispatch.ts`:

1. Split `sendEmail` and `sendSms` into "resolve the mapping" and "send this template":
   ```ts
   export const sendEmailTemplate = (context: NotificationContext, templateKey: string, deps: SendDependencies) => …;
   export const sendSmsTemplate = (context: NotificationContext, templateKey: string, deps: SendDependencies) => …;
   ```
   The existing `sendEmail` / `sendSms` call `resolveTemplate` and then these. `dispatchNotification` (mappings
   mode) behaves exactly as before; its tests must pass unchanged.
2. Add the template-fit check inside `sendEmailTemplate` / `sendSmsTemplate`: after loading the template,
   if `!templateFitsTrigger(template.notification, { resourceTypeId, messageTypes: [messageType] })`, skip
   with the new reason `template-not-for-message`. This protects against a template whose profile was changed
   after the rule was saved.
3. Extend `SkipReason` with `'no-rule'` and `'template-not-for-message'`.

### 7. Rules mode

`notification-sender/src/notifications/rule-dispatch.ts`:

```ts
export const dispatchByRules = async (input: {
  message: Message;
  subject: MessageSubject;
  rules: StoredRule[];
  languages: string[];
  deps: SendDependencies;
}): Promise<{ outcomes: ChannelOutcome[]; evaluations: RuleEvaluation[]; selections: ActionSelection[] }> => {
  // 1. recipients without side effects: email via recipientOf(order.customerEmail || customer.email),
  //    phone via resolveRecipientPhone(customer, order)
  // 2. smsConsent via hasSmsConsent(deps.channels.sms?.consentCustomField, { customer, order })
  // 3. context = buildRuleContext({ message, order, customer, recipients, smsConsent, stateKeys })
  // 4. { selections, evaluations } = selectActions(rules, context)
  // 5. no selection → both channels skipped with 'no-rule'; return without building data
  // 6. notificationContext = await buildNotificationContext(message, subject, languages)
  // 7. for each channel: its selection → send…Template(notificationContext, templateKey, deps);
  //    no selection → skipped 'no-rule'. Each channel in its own runChannel, as today.
};
```

The recipient logic in step 1 must give the **same** answer as the handlers. Extract the existing expressions
into one helper (`recipientsOf(customer, order)`) and use it in both places.

### 8. The controller

In `notification-sender/src/controllers/event.controller.ts`, after the self-created check:

```ts
const routing = await loadRoutingSettings();
if (routing.mode === 'mappings') {
  // today's code path, unchanged
} else {
  if (!isSupportedMessageType(message.type)) → info 'Message type not supported', 200
  const subject = await loadMessageSubject(message);
  if (!subject) → info 'Resource no longer exists', 200
  const { rules, invalidKeys } = await loadRules();
  const { outcomes, evaluations, selections } = await dispatchByRules(…);
  logger.info('Rules evaluated', {
    ...log,
    matched: evaluations.filter((e) => e.result === 'matched').map((e) => e.key),
    selections: selections.map(({ channel, ruleKey, templateKey }) => ({ channel, ruleKey, templateKey })),
    invalidRules: invalidKeys,
  });
  outcomes.forEach((outcome) => logOutcome(base, outcome));
  response.status(decideAck(outcomes)).send();
}
```

`decideAck` is unchanged: with at most one outcome per channel its meaning is the same. Never log the
context, the trace values or the template data.

Localized texts (`loadAdditionalLocalizations`) are loaded per message type as today; a message type without a
localization entry gets no `messages.*`, which is fine.

### 9. Keep the Merchant Center compiling

The shared `notification-template.ts` and `keys.ts` now allow the generic profiles, so TypeScript will report
every `Record<NotificationKey, …>` in the Merchant Center that indexes by a template's `notification`. Fix them
with the smallest change that compiles and is correct:

- `notification-manager/src/templates/defaults.ts` (`DEFAULT_SUBJECT`), `defaults-email.ts`, `defaults-sms.ts`:
  add entries for `order-event` and `customer-event` (a neutral subject such as `Update on your order
  {{orderNumber}}`, and a short default body).
- `notification-manager/src/templates/variables.ts` (`MESSAGE_TYPE`): use `OrderPaymentStateChanged` and the
  customer sample's message type for the generic profiles.
- `notification-manager/src/components/mappings/mapping-helpers.ts` (`NOTIFICATION_LABELS`): mappings stay
  limited to the six notification keys; type the record by `NotificationKey`, not `DataProfile`.

Let `npm run typecheck` in `notification-manager` guide you; do not add UI in this phase.

### 10. A test script for rules (dev only)

Add `notification-sender/scripts/put-rule.ts` (excluded from the build) that writes a rule JSON file to
`notification-rules/<uuid>` and the routing mode, using the connector's `.env` credentials. Document it in
`docs/development.md`. This is how phase 3 is tested end to end before phase 5 exists.

## Tests to write

| File | Cases |
|---|---|
| `tests/settings/settings-store.spec.ts` | 404, invalid, valid, 500 throws |
| `tests/rules/rule-store.spec.ts` | Valid and invalid rules; invalid logged by key; empty container |
| `tests/subjects/load-subject.spec.ts` | Each resource type; guest order; 404 → undefined; state keys for `OrderStateTransition` |
| `tests/notifications/template-data.spec.ts` | Superset contract for every dedicated builder |
| `tests/notifications/rule-dispatch.spec.ts` | No rule → both `no-rule`, **no** data built (assert the token mint mock is not called for `CustomerCreated`); one SMS rule matches → SMS sent, email `no-rule`; phone missing → `no-recipient`; consent false → `no-consent` even when the rule matched; template of another profile → `template-not-for-message`; `OrderStateTransition` from `picking` to `shipped` matches a `change.from`/`change.to` rule |
| `tests/controllers/event.controller.spec.ts` | Mappings mode unchanged (existing tests); rules mode end to end for `OrderCreated` and for a generic `OrderPaymentStateChanged`; unsupported type → 200; log contains rule keys but no email or phone |

## Acceptance criteria

- [ ] With no routing object, every existing test passes and behaviour is identical to 2.x.
- [ ] With `mode: 'rules'` and the rules from `docs/rules.md` examples (phase 6) written by the script, a test
      order in a development Project sends: SMS only when the order has a valid mobile number, email only when
      it has an email address, and a transition email only for the configured from/to states.
- [ ] No token is minted for a `CustomerCreated` message when no rule selects an action.
- [ ] Logs contain message id, rule keys, template keys and outcomes, and no customer data.
- [ ] All checks in the README "Before every push" pass.

## Rollback

Set `mode` back to `mappings` (or delete the routing object): the connector uses mappings again immediately,
without a redeploy. Reverting the code also works; the rule objects are then ignored.
