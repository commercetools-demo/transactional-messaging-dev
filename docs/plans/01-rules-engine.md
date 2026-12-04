# Phase 1: shared catalog and rules engine

**Branch:** `feat/rules-engine` · **Depends on:** nothing (decisions D1–D4 in the [README](./README.md)) ·
**Size:** 3–4 days

## Goal

A dependency-free TypeScript package, `packages/notification-rules`, that both apps use. It has:

1. the **message catalog**: which resource types and message types the connector supports;
2. the **data profiles**: which template variables a message produces, and which templates fit a trigger;
3. the **field catalog**: which fields a condition can test, with their types;
4. the **rule schema** and its validating parser;
5. the **condition evaluator** and **action selection**.

Nothing in the apps uses it yet. Phases 2, 3 and 5 wire it in.

Out of scope: React (phase 4), fetching anything from commercetools (phase 3), the Merchant Center UI.

## Why its own package

The connector decides what to send; the Merchant Center shows the merchant what the connector *will*
decide. If both run the same evaluator, a "test this rule" result can be trusted. Today the repository
shares code by copying files from `notification-sender/src` into `notification-manager/src/shared` with
`tools/sync-shared.mjs`, because Connect builds each app alone and cannot resolve a `file:` or workspace
dependency. This package follows the same rule: until decision D1 says "publish", its `src` folder is
**copied** into both apps.

## Files to create

```text
packages/notification-rules/
  package.json
  tsconfig.json
  jest.config.cjs
  README.md
  src/
    index.ts
    catalog/channels.ts
    catalog/message-types.ts
    catalog/data-profiles.ts
    catalog/fields.ts
    conditions/condition.ts
    conditions/validate.ts
    conditions/evaluate.ts
    conditions/path.ts
    context/rule-context.ts
    rules/rule.ts
    rules/select-actions.ts
  tests/
    message-types.spec.ts
    data-profiles.spec.ts
    fields.spec.ts
    validate.spec.ts
    evaluate.spec.ts
    path.spec.ts
    rule.spec.ts
    select-actions.spec.ts
```

**Rules for `src/`** (because it is copied into two different build systems):

- No imports from outside `src/`, and no npm dependencies. Type-only imports from
  `@commercetools/platform-sdk` are allowed in `context/rule-context.ts` (both apps already have it).
- Relative imports without file extensions (`'./condition'`, not `'./condition.js'`), as the existing shared
  files do.
- No `console`, no `process`, no `window`. Pure functions only.
- Every file starts with this comment:
  `// Source: packages/notification-rules. Copied into the apps by tools/sync-shared.mjs.`

## Step 1: the package skeleton

1. Create `packages/notification-rules/package.json`:
   ```json
   {
     "name": "@commercetools-labs/notification-rules",
     "version": "0.1.0",
     "private": true,
     "license": "MIT",
     "description": "Message catalog, rule schema and condition evaluator for transactional-messaging.",
     "main": "src/index.ts",
     "scripts": {
       "test": "jest --config jest.config.cjs",
       "typecheck": "tsc --noEmit"
     },
     "devDependencies": {
       "@commercetools/platform-sdk": "<same version as notification-sender/package.json>",
       "@types/jest": "<same as notification-sender>",
       "jest": "<same as notification-sender>",
       "ts-jest": "<same as notification-sender>",
       "typescript": "<same as notification-sender>"
     }
   }
   ```
   Copy the exact versions from `notification-sender/package.json` so the lockfiles stay boring. Keep
   `"private": true` until decision D1 says publish (see Step 10).
2. Create `tsconfig.json` with `"strict": true`, `"noEmit": true`, `"target": "ES2022"`,
   `"module": "commonjs"`, `"include": ["src", "tests"]`.
3. Create `jest.config.cjs` by copying `notification-sender/jest.config.cjs` and pointing `roots` at `tests`.
4. Install: `npm --prefix packages/notification-rules install`.
5. In the root `package.json`, add the package to `install:apps`, `typecheck` and `test`, for example:
   ```json
   "test": "npm --prefix packages/notification-rules test && npm --prefix notification-sender test && npm --prefix notification-manager test --if-present"
   ```

## Step 2: channels and the message catalog

`src/catalog/channels.ts`:

```ts
export const CHANNELS = ['email', 'sms'] as const;
export type Channel = (typeof CHANNELS)[number];
export const isChannel = (value: unknown): value is Channel =>
  typeof value === 'string' && (CHANNELS as readonly string[]).includes(value);
```

`src/catalog/message-types.ts` lists what the connector can handle. Copy the per-resource message type
lists for `order`, `customer` and `customer-password-token` from the visualizer
([`subscription-message-types.ts`](https://github.com/commercetools/visualizer/blob/main/visualizer/src/components/subscriptions/subscription-messages-form/subscription-message-types.ts) in the public `commercetools/visualizer` repository, MIT,
same copyright holder; keep a comment saying where they came from and when). Do **not** copy the other
resource types: the connector cannot fetch them (decision D3).

```ts
/** Resource types the connector can fetch with the scopes in connect.yaml. */
export const SUPPORTED_RESOURCE_TYPES = ['order', 'customer', 'customer-password-token'] as const;
export type SupportedResourceType = (typeof SUPPORTED_RESOURCE_TYPES)[number];

/** Message types per resource type, as accepted by MessageSubscription.types. */
export const MESSAGE_TYPES_BY_RESOURCE: Readonly<Record<SupportedResourceType, readonly string[]>> = {
  order: [/* 57 entries copied from the visualizer, sorted */],
  customer: [/* 32 entries */],
  'customer-password-token': ['CustomerPasswordTokenCreated'],
};

export const resourceTypeOf = (messageType: string): SupportedResourceType | undefined => { /* look up */ };
export const isSupportedMessageType = (messageType: string): boolean => resourceTypeOf(messageType) !== undefined;
```

Two notes for the junior developer:

- `OrderImported` and `ReturnInfoAdded` etc. are in the `order` list. Check that **every** type in today's
  `SUBSCRIPTION_MESSAGES` (`notification-sender/src/connector/subscription.ts`) is in the catalog; the test
  below enforces it.
- The visualizer pins per-resource counts in a spec. Copy that idea: the test fails when someone edits the
  list by accident.

## Step 3: data profiles

A *data profile* is the set of template variables a message produces. Today's six notification keys become
profiles, and each supported resource type gets a generic profile for message types without a dedicated
builder.

`src/catalog/data-profiles.ts`:

```ts
import type { SupportedResourceType } from './message-types';

/** Today's notification keys. Do not rename: they are stored in templates and mappings. */
export const NOTIFICATION_PROFILES = [
  'customer-registration',
  'customer-password-reset',
  'order-confirmation',
  'order-state-change',
  'shipment-state-change',
  'order-refund',
] as const;

/** One per resource type: variables every message of that resource has. */
export const GENERIC_PROFILES = ['order-event', 'customer-event'] as const;

export const DATA_PROFILES = [...NOTIFICATION_PROFILES, ...GENERIC_PROFILES] as const;
export type DataProfile = (typeof DATA_PROFILES)[number];

/** Message types with a dedicated builder. Moved here from notification-sender/src/notifications/registry.ts. */
export const PROFILE_BY_MESSAGE_TYPE: Readonly<Record<string, DataProfile>> = {
  CustomerCreated: 'customer-registration',
  CustomerPasswordTokenCreated: 'customer-password-reset',
  OrderCreated: 'order-confirmation',
  OrderImported: 'order-confirmation',
  OrderStateChanged: 'order-state-change',
  OrderStateTransition: 'order-state-change',
  OrderShipmentStateChanged: 'shipment-state-change',
  ReturnInfoAdded: 'order-refund',
  ReturnInfoSet: 'order-refund',
};

export const GENERIC_PROFILE_BY_RESOURCE: Readonly<Record<SupportedResourceType, DataProfile>> = {
  order: 'order-event',
  customer: 'customer-event',
  'customer-password-token': 'customer-event',
};

/** The profile a message type produces: its dedicated one, else its resource's generic one. */
export const profileForMessageType = (messageType: string): DataProfile | undefined => { /* … */ };

/**
 * Whether a template written for `templateProfile` can be sent for every message type of a trigger.
 * True when the template uses the trigger resource's generic profile (every message of that resource has
 * those variables), or when every trigger message type produces exactly `templateProfile`.
 */
export const templateFitsTrigger = (
  templateProfile: DataProfile,
  trigger: { resourceTypeId: SupportedResourceType; messageTypes: readonly string[] }
): boolean => { /* … */ };
```

**Important contract for phase 3:** the dedicated builders must produce *a superset* of their resource's
generic variables. Phase 3 does this by spreading the generic data first. That is what makes a generic
template safe to send for any message of its resource.

## Step 4: the rule context

The condition evaluator never sees raw commercetools resources. It sees a small, flat, documented object.
This keeps conditions stable when the commercetools API adds fields, and it is the only place where
"derived" fields (a valid phone number, SMS consent, state keys) are computed.

`src/context/rule-context.ts`:

```ts
export type RuleContext = {
  message: { type: string; resourceTypeId: string };
  /** The resolved recipients: what the channels would actually send to. */
  recipient: {
    /** Order email, else customer email. Absent when empty. */
    email?: string;
    /** E.164 number from resolveRecipientPhone. Absent when no address has a valid number. */
    phone?: string;
    /** Result of hasSmsConsent: true when no consent field is configured. */
    smsConsent: boolean;
  };
  /** Before and after values of the state the message reports. Present only for the message types below. */
  change?: { from?: string; to?: string };
  order?: {
    orderNumber?: string;
    orderState: string;
    shipmentState?: string;
    paymentState?: string;
    /** Key of the custom workflow State (Order.state), when it has one. */
    stateKey?: string;
    totalCentAmount: number;
    currencyCode: string;
    country?: string;
    storeKey?: string;
    origin: string;
    isGuest: boolean;
    locale?: string;
    shippingCountry?: string;
    billingCountry?: string;
    lineItemCount: number;
    skus: string[];
    /** Order Custom Fields, by name. */
    custom: Record<string, unknown>;
  };
  customer?: {
    isEmailVerified: boolean;
    locale?: string;
    storeKeys: string[];
    custom: Record<string, unknown>;
  };
};
```

`change` per message type:

| Message type | `change.from` | `change.to` | Values |
|---|---|---|---|
| `OrderStateChanged` | `oldOrderState` | `orderState` | `Open`, `Confirmed`, `Complete`, `Cancelled` |
| `OrderStateTransition` | key of `oldState` | key of `state` | Keys of the Project's States of type `OrderState`. The message carries State **references by id**; phase 3 fetches them and passes the keys in |
| `OrderShipmentStateChanged` | `oldShipmentState` | `shipmentState` | `Shipped`, `Delivered`, `Ready`, `Pending`, `Delayed`, `Partial`, `Backorder`, `Canceled` |
| `OrderPaymentStateChanged` | `oldPaymentState` | `paymentState` | `BalanceDue`, `Failed`, `Pending`, `CreditOwed`, `Paid` |

Verify the enum values against the API reference before writing them (Order `orderState`, `shipmentState`
and `paymentState` in the Orders API docs) and link the docs page in a comment.

Write a pure builder:

```ts
export type RuleContextInput = {
  message: Message;                       // from @commercetools/platform-sdk, type-only import
  order?: Order;
  customer?: Customer;
  recipients: { email?: string; phone?: string };
  smsConsent: boolean;
  /** State id → key, for OrderStateTransition and Order.state. Missing ids are left undefined. */
  stateKeys?: Readonly<Record<string, string>>;
};
export const buildRuleContext = (input: RuleContextInput): RuleContext => { /* … */ };
```

The phone, email and consent are **inputs**, not computed here, because the connector already computes them
(`resolveRecipientPhone`, `recipientOf`, `hasSmsConsent`). That way the condition "phone is set" can never
disagree with what the SMS channel sends to. (A merchant who writes `shippingAddress.mobile` instead would get
a rule that matches an invalid number and then skips.)

## Step 5: the field catalog

`src/catalog/fields.ts` describes every field a condition may use.

```ts
export type FieldType = 'string' | 'number' | 'boolean' | 'enum' | 'stringList';

export type FieldDefinition = {
  /** Dot path into RuleContext, for example 'order.shippingCountry'. */
  path: string;
  type: FieldType;
  /** English label; the Merchant Center translates by path (phase 5). */
  label: string;
  /** Group heading in the field picker. */
  group: 'Recipient' | 'Change' | 'Order' | 'Customer' | 'Custom fields';
  /** Resource types the field exists for. */
  resourceTypes: readonly SupportedResourceType[];
  /** If set, the field exists only for these message types (the `change.*` fields). */
  messageTypes?: readonly string[];
  /** Fixed values for 'enum'. */
  enumValues?: readonly string[];
  /** Values the Merchant Center loads at runtime, for example the Project's order States. */
  enumSource?: 'orderStates';
  /** For amounts in cents: the builder shows and accepts decimal amounts. */
  unit?: 'cents';
};

export const FIELDS: readonly FieldDefinition[] = [ /* … */ ];

/** The fields a condition can use for a trigger: those that exist for every message type of the trigger. */
export const fieldsFor = (trigger: { resourceTypeId: SupportedResourceType; messageTypes: readonly string[] }): FieldDefinition[] => { /* … */ };

/** Custom Fields are open-ended: 'order.custom.<name>' or 'customer.custom.<name>', typed by the author. */
export const CUSTOM_FIELD_PATH = /^(order|customer)\.custom\.[A-Za-z0-9_-]{1,64}$/;
```

Fill `FIELDS` with one entry per `RuleContext` leaf (for example `recipient.email` string,
`recipient.phone` string, `recipient.smsConsent` boolean, `order.totalCentAmount` number with `unit: 'cents'`,
`order.orderState` enum, `order.skus` stringList, `change.to` enum for `OrderStateChanged`). For `change.from`
and `change.to` add **one entry per message type** in the table above, with that message type in
`messageTypes`, so the enum values match the message.

`fieldsFor` returns a field when its `resourceTypes` include the trigger's resource and, if `messageTypes`
is set, every trigger message type is in it. So a rule triggered by `OrderStateChanged` *and* `OrderCreated`
cannot use `change.to`; that is intended.

## Step 6: conditions

`src/conditions/condition.ts`:

```ts
export type Operator =
  | 'equals' | 'notEquals' | 'in' | 'notIn' | 'contains' | 'startsWith'
  | 'greaterThan' | 'greaterThanOrEqual' | 'lessThan' | 'lessThanOrEqual'
  | 'isSet' | 'isNotSet' | 'isTrue' | 'isFalse'
  | 'containsAny' | 'containsAll' | 'containsNone' | 'isEmpty' | 'isNotEmpty';

export const OPERATORS_BY_TYPE: Readonly<Record<FieldType, readonly Operator[]>> = {
  string: ['equals', 'notEquals', 'in', 'notIn', 'contains', 'startsWith', 'isSet', 'isNotSet'],
  enum: ['equals', 'notEquals', 'in', 'notIn', 'isSet', 'isNotSet'],
  number: ['equals', 'notEquals', 'greaterThan', 'greaterThanOrEqual', 'lessThan', 'lessThanOrEqual', 'isSet', 'isNotSet'],
  boolean: ['isTrue', 'isFalse'],
  stringList: ['containsAny', 'containsAll', 'containsNone', 'isEmpty', 'isNotEmpty'],
};

/** What value an operator takes. */
export const VALUE_KIND: Readonly<Record<Operator, 'none' | 'single' | 'list'>> = { /* isSet → none, in → list, … */ };

export type Comparison = {
  kind: 'comparison';
  /** Stable id, so the React builder can key list items. Generated with crypto.randomUUID(). */
  id: string;
  field: string;
  operator: Operator;
  value?: string | number | string[];
  /** Only for Custom Fields, whose type is not in the catalog. */
  fieldType?: FieldType;
};

export type ConditionGroup = {
  kind: 'group';
  id: string;
  combinator: 'and' | 'or';
  /** Inverts the group: "none of" / "not all of". */
  negate?: boolean;
  conditions: Array<Comparison | ConditionGroup>;
};

export const LIMITS = { maxDepth: 3, maxComparisons: 50, maxStringLength: 256, maxListLength: 100 } as const;

export const emptyCondition = (id: string): ConditionGroup => ({ kind: 'group', id, combinator: 'and', conditions: [] });
```

A rule's condition is always a `ConditionGroup`. An empty `and` group matches every message.

### Evaluation semantics (write these into the code as a doc comment, and test every row)

| Operator | Field missing (`undefined`, `null`, `''`) | Otherwise |
|---|---|---|
| `isSet` / `isNotSet` | false / true | true / false |
| `equals` | false | strict equality; strings are case-sensitive |
| `notEquals` | **true** | strict inequality |
| `in` / `notIn` | false / **true** | value is / is not in the list |
| `contains` / `startsWith` | false | `String.prototype.includes` / `startsWith` |
| `greaterThan` … `lessThanOrEqual` | false | numeric comparison; a non-number field value is false |
| `isTrue` / `isFalse` | false / false | `=== true` / `=== false` |
| `containsAny` / `containsAll` | false | at least one / every listed value is in the field's list |
| `containsNone` | **true** | no listed value is in the field's list |
| `isEmpty` / `isNotEmpty` | true / false | length is 0 / greater than 0 |
| `and` group | — | every child matches (empty → true) |
| `or` group | — | at least one child matches (empty → false) |
| `negate: true` | — | the group's result inverted |

Write down the "missing" column in the Merchant Center help text too (phase 5): a merchant must know that
"country is not DE" matches orders without a country.

`src/conditions/path.ts`: `readPath(context: RuleContext, path: string): unknown`.

- Split on `.`. Walk with `Object.prototype.hasOwnProperty.call`. Return `undefined` for any segment that is
  not an own property.
- Refuse the segments `__proto__`, `prototype` and `constructor` (return `undefined`). This is what keeps a
  stored rule from reaching anything but data.

`src/conditions/validate.ts`:

```ts
export type ConditionError = { id: string; code: 'unknown-field' | 'operator-not-allowed' | 'value-missing'
  | 'value-not-allowed' | 'too-deep' | 'too-many' | 'too-long' };
export const validateCondition = (condition: ConditionGroup, fields: readonly FieldDefinition[]): ConditionError[] => { /* … */ };
```

Each error carries the `id` of the comparison or group, so the builder can show it next to the right row.
Check: the field exists in `fields` or matches `CUSTOM_FIELD_PATH` with a `fieldType`; the operator is in
`OPERATORS_BY_TYPE` for the type; the value matches `VALUE_KIND` (and for `enum` with `enumValues`, every value
is one of them; skip that check for `enumSource` fields, whose values are only known in the Project); numbers
are finite; the limits hold.

`src/conditions/evaluate.ts`:

```ts
export type ComparisonTrace = { id: string; matched: boolean };
export type EvaluationResult = { matched: boolean; trace: ComparisonTrace[] };
export const evaluateCondition = (condition: ConditionGroup, context: RuleContext): EvaluationResult => { /* … */ };
```

Evaluate **every** comparison (no short-circuit) so the trace is complete; the cost is negligible at 50
comparisons. Never throw: an unexpected shape evaluates to `false`.

## Step 7: the rule

`src/rules/rule.ts`:

```ts
/** Custom Object container. Keys are random UUIDs (crypto.randomUUID()). */
export const RULES_CONTAINER = 'notification-rules';

export type RuleAction = { channel: Channel; templateKey: string };

export type NotificationRule = {
  schemaVersion: 1;
  /** 1–100 characters. */
  name: string;
  /** Up to 500 characters. */
  description?: string;
  enabled: boolean;
  /** Integer 0–10000. Lower runs first. Ties are broken by Custom Object key. */
  priority: number;
  trigger: {
    resourceTypeId: SupportedResourceType;
    /** 1–20 message types, all of `resourceTypeId`. */
    messageTypes: string[];
  };
  condition: ConditionGroup;
  /** 1 or 2 actions, at most one per channel. */
  actions: RuleAction[];
};

export type RuleParseResult =
  | { ok: true; rule: NotificationRule }
  | { ok: false; errors: string[] };

/** Validates a Custom Object value. Never throws. */
export const parseNotificationRule = (value: unknown): RuleParseResult => { /* … */ };
```

The parser checks: `schemaVersion === 1`; name length; priority an integer in range; the resource is
supported; every message type is in `MESSAGE_TYPES_BY_RESOURCE[resourceTypeId]`; `validateCondition` with
`fieldsFor(trigger)` returns no errors; 1–2 actions, no duplicate channel, every `templateKey` matches
`TEMPLATE_KEY_PATTERN` (copy the pattern `/^[-_~.a-zA-Z0-9]{2,256}$/` from
`notification-sender/src/templates/notification-template.ts` into this package and have that file import it
from here in phase 3). Return all errors, not only the first, so the Merchant Center can list them.

The parser does **not** check that the template exists or fits the trigger: that needs the template, which is
loaded elsewhere. `templateFitsTrigger` (Step 3) is the function the editor and the connector call for that.

## Step 8: choosing what to send

`src/rules/select-actions.ts`:

```ts
export type StoredRule = { key: string; rule: NotificationRule };

export type RuleEvaluation = {
  key: string;
  /** 'not-triggered' when the message type is not in the trigger, 'disabled' when switched off. */
  result: 'matched' | 'not-matched' | 'not-triggered' | 'disabled';
  trace?: ComparisonTrace[];
};

export type ActionSelection = { channel: Channel; ruleKey: string; templateKey: string };

/**
 * First match per channel (decision D2): rules sorted by priority, then key. The first matching rule with an
 * email action decides the email; the first matching rule with an SMS action decides the SMS.
 */
export const selectActions = (
  rules: readonly StoredRule[],
  context: RuleContext
): { selections: ActionSelection[]; evaluations: RuleEvaluation[] } => { /* … */ };
```

Keep evaluating after both channels are taken, so `evaluations` shows every rule's result (useful for the
Merchant Center test panel and for debug logs).

If decision D2 becomes "all match", only this function and its tests change.

## Step 9: wire the copies

Extend `tools/sync-shared.mjs` with **directory** entries:

```js
{
  dir: 'packages/notification-rules/src',
  targets: ['notification-sender/src/rules-engine', 'notification-manager/src/shared/rules-engine'],
}
```

- Copy every `.ts` file under `dir`, keeping sub-folders, and prepend the same `// GENERATED …` header the
  script already writes (`headerFor`).
- `--check` must also fail when a target folder contains a file that is **not** in the source (a deleted
  source file must not live on in a copy).
- Keep the existing file entries working unchanged.

Run `npm run sync:shared` and commit the copies. Generated copies are not linted:
`notification-manager/eslint.config.mjs` already ignores `src/shared/**`, which covers its copy; add
`'src/rules-engine/**'` to the `ignores` array in `notification-sender/eslint.config.mjs`. The package itself is
linted and tested in `packages/notification-rules`.

Then make the **existing** shared files use the package, so there is one source of truth:

- `notification-sender/src/notifications/keys.ts`: re-export `CHANNELS`, `Channel`, `isChannel` from
  `../rules-engine/catalog/channels`, and define `NOTIFICATION_KEYS` as `NOTIFICATION_PROFILES` from
  `../rules-engine/catalog/data-profiles`. Keep the exported names (`NotificationKey`, `isNotificationKey`)
  so no other file changes. Update its header comment: it now has imports. Its copy at
  `notification-manager/src/shared/notifications/keys.ts` resolves `../rules-engine/…` to
  `notification-manager/src/shared/rules-engine/…`, which is why that is the target folder.
- `notification-sender/src/notifications/registry.ts`: replace `NOTIFICATION_BY_MESSAGE_TYPE` with
  `PROFILE_BY_MESSAGE_TYPE` filtered to `NOTIFICATION_PROFILES` (or keep the name as an alias). Run the
  existing `tests/notifications/registry.spec.ts`; it must pass unchanged.

## Step 10 (only if decision D1 says publish)

Publish from GitHub Actions with npm trusted publishing (OIDC), so no npm token is stored anywhere:

1. On npmjs.com, in the package's settings, add a trusted publisher: this GitHub repository and the workflow file
   name below. (For a package that does not exist yet, publish `0.0.0` once by hand, then add the publisher.)
2. Add `.github/workflows/publish-notification-rules.yml`, triggered on tags `notification-rules-v*`, with
   `permissions: { id-token: write, contents: read }`. Steps: checkout, `actions/setup-node` with
   `registry-url: https://registry.npmjs.org`, `npm ci`, `npm test`, `npm run build`, `npm publish --provenance
   --access public`, all with `working-directory: packages/notification-rules`. Use an npm version that supports
   trusted publishing (check the npm documentation for the minimum).
3. Package changes: set `"private": false`, add a `build` script (`tsc -p tsconfig.build.json` to `dist/`, CommonJS
   and `.d.ts`), `"main": "dist/index.js"`, `"types": "dist/index.d.ts"`, `"files": ["dist"]`.

The apps keep using the vendored copy until a later phase switches them to the published version; do not do both at
once.

## Tests to write

| File | Cases |
|---|---|
| `message-types.spec.ts` | Counts per resource pinned. Every type in `SUBSCRIPTION_MESSAGES` (copy the list into the test) is supported. `resourceTypeOf('OrderCreated') === 'order'`. Unknown type → `undefined` |
| `data-profiles.spec.ts` | Every key of `PROFILE_BY_MESSAGE_TYPE` is in the catalog. `profileForMessageType('OrderPaymentStateChanged') === 'order-event'`. `templateFitsTrigger`: generic template fits any order trigger; `order-confirmation` fits `[OrderCreated, OrderImported]`, not `[OrderCreated, OrderStateChanged]`; a `customer-event` template does not fit an order trigger |
| `fields.spec.ts` | Every `FIELDS` path is readable on a fully filled sample `RuleContext`. `fieldsFor` hides `change.*` for mixed triggers. Enum fields have values or a source |
| `path.spec.ts` | Nested read; missing segment → `undefined`; `__proto__`, `constructor`, `prototype` → `undefined`; arrays are not walked by index |
| `validate.spec.ts` | One test per `ConditionError` code; a valid tree returns `[]`; Custom Field without `fieldType` → `unknown-field` |
| `evaluate.spec.ts` | One test per row of the semantics table; nested `and`/`or`/`negate`; trace contains every comparison id; malformed input → `matched: false`, no throw |
| `rule.spec.ts` | Valid rule parses. Each invalid case returns an error (and several errors at once). Unknown message type for the resource is rejected |
| `select-actions.spec.ts` | Priority order; tie broken by key; first match per channel; a rule with both actions fills both; disabled and not-triggered rules appear in `evaluations`; no rules → no selections |

Aim for 100 % line coverage on `conditions/` and `rules/`; it is small and everything downstream depends on it.

## Acceptance criteria

- [ ] `npm --prefix packages/notification-rules test` and `typecheck` pass.
- [ ] `npm run sync:shared` writes both copies; `npm run check:shared` fails if a copy is edited or a stale
      file is left in a target folder.
- [ ] `keys.ts` and `registry.ts` use the package; all existing sender and Merchant Center tests pass
      unchanged.
- [ ] No file in `packages/notification-rules/src` imports anything outside `src/` except type-only
      `@commercetools/platform-sdk` imports.
- [ ] The package README documents the rule schema, the field catalog and the evaluation table.

## Rollback

Revert the pull request. Nothing reads the package yet except `keys.ts` and `registry.ts`, whose exports are
unchanged.
