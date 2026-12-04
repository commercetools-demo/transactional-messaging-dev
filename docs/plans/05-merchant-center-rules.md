# Phase 5: rules in the Merchant Center

**Branch:** `feat/mc-rules` · **Depends on:** phases 2, 3 and 4 · **Size:** 6–8 days (split into the
three pull requests suggested at the end if it gets large)

## Goal

Merchants create, edit, test, enable and order rules in the Merchant Center, and switch the connector from
mappings to rules safely. After this phase, nothing about *when* a message is sent needs a deployment.

Out of scope: new channels, new resource types, deleting the Mappings page (it stays, deprecated, until 4.0).

## What the merchant sees

| Page | Purpose |
|---|---|
| **Rules** (new, first submenu item) | List of rules: priority, name, trigger, condition summary, actions, enabled switch, status. Mode banner |
| **Rule editor** (new, `ModalPage` like the template editor) | Name, trigger, condition builder, actions, test panel |
| **Listening** (phase 2) | Unchanged, plus "Used by rules" per message type |
| **Templates** | The data profile picker offers the generic profiles ("Any order message", "Any customer message") |
| **Mappings** | Banner when the connector is in rules mode: "Mappings are not used. Rules decide what is sent." |

## Step 1: scopes and routes

1. `custom-application-config.mjs`: add `'view_states'` to `oAuthScopes.view` (order States for transition
   conditions). Add `'view_orders'` and `'view_customers'` to `oAuthScopes.manage`, **not** `view`: the app's View
   permission would otherwise give every user with access to this app read access to all orders and customers,
   even when their Merchant Center role cannot see them elsewhere. Consequence: testing a rule against a **real**
   order or customer needs the Manage permission; testing against samples works with View.
   `manage_subscriptions` was added in phase 2.
2. `submenuLinks`: add `rules` **first**, then templates, listening, localizations, mappings.
3. `src/routes.tsx`: `rules` route; redirect the app root to `rules` instead of `templates`.
4. Note for `docs/deployment.md` (phase 6): the Merchant Center application now requests these scopes.

## Step 2: data hooks

| Hook | File | Returns |
|---|---|---|
| `useRules()` | `src/hooks/use-rules.ts` | `{ rules: Array<{ key; version; rule?: NotificationRule; errors?: string[] }>, loading, error, refetch }`. Reads `RULES_CONTAINER` (limit 500) with the existing custom object connector and parses each value with `parseNotificationRule`. Invalid ones are kept with their `errors` so the list can show them |
| `useRuleWriter()` | same file | `save(key, rule, version?)`, `remove(key, version)`. Pass `version` to get a conflict instead of overwriting a concurrent edit. New keys: `crypto.randomUUID()` |
| `useRoutingSettings()` | `src/hooks/use-routing-settings.ts` | `{ settings: RoutingSettings, version?, save(mode) }`, defaulting to `DEFAULT_ROUTING` |
| `useOrderStates()` | `src/hooks/use-order-states.ts` | `Array<{ value: key; label: localized name }>` of States with `type = "OrderState"` (GraphQL `states(where: "type=\"OrderState\"")`). States without a key are listed as disabled with a hint "Give this State a key to use it in rules" |

Unit-test the pure parts (mapping GraphQL results to these shapes) in `*.spec.ts` files next to the hooks.

## Step 3: rule helpers (pure, test first)

`src/components/rules/rule-helpers.ts`:

```ts
export type RuleStatus =
  | 'ok'
  | 'invalid'                 // parse errors
  | 'not-listening'           // a trigger message type is not in the listening settings
  | 'template-missing'        // an action's template key does not exist
  | 'template-does-not-fit';  // templateFitsTrigger is false for an action's template

export const ruleStatuses = (input: {
  rule: NotificationRule;
  listening: ListeningSettings;
  templates: StoredTemplate[];
}): RuleStatus[];

export const sortRules = (rules: StoredRule[]): StoredRule[];   // same order as selectActions
export const nextPriority = (rules: StoredRule[]): number;      // highest + 10, so there is room in between
export const emptyRule = (newId: () => string): NotificationRule;
export const duplicateRule = (rule: NotificationRule): NotificationRule;  // name + " (copy)", disabled

/** Mappings → rules, for "Convert mappings to rules". */
export const rulesFromMappings = (mappings: NotificationMapping[], newId: () => string): NotificationRule[];
```

`rulesFromMappings`:

- One rule per notification key that has at least one mapping.
- Trigger: the resource and every message type whose `PROFILE_BY_MESSAGE_TYPE` is that notification
  (for example `order-confirmation` → `order`, `[OrderCreated, OrderImported]`).
- Condition: empty (always). A missing recipient already skips the channel.
- Actions: one per mapping, with its `templateKey`.
- `enabled`: true when at least one of its mappings is enabled. If only one of two mappings is enabled, keep
  only the enabled mapping's action (a rule cannot switch off a single action).
- Priority: 1000, 1010, 1020… so merchants can put more specific rules in front (lower numbers).
- Name: the notification label + " (from mappings)".

Test every case, including "both mappings disabled → disabled rule with both actions".

## Step 4: the rules list

`src/components/rules/rule-list.tsx`, modelled on `src/components/templates/template-list.tsx`:

- **Mode banner** at the top:
  - Mappings mode, no rules: "The connector sends according to Mappings. Convert them to rules to add
    conditions." Button **Convert mappings to rules** (Step 7).
  - Mappings mode, some rules exist: "These rules are not active yet. The connector still uses Mappings."
    Buttons **Convert mappings to rules** and **Activate rules** (Step 7).
  - Rules mode: "Rules decide what is sent." Link **Switch back to mappings** (Step 7).
- `DataTable` columns: Priority, Name, When (trigger message types, shortened), If (`ConditionSummary`,
  truncated with a tooltip), Then (channel icons + template names), Enabled (`Switch`, saves immediately with
  the rule's version), Status (badges from `ruleStatuses`, with a tooltip explaining each).
- Row click opens the editor. "Add rule" button (Manage permission only). Row menu: Duplicate, Delete (with a
  `ConfirmationDialog`), Move up / Move down (swap priorities with the neighbour and save both).
- Empty state: one sentence and the "Add rule" button.

## Step 5: the rule editor

`src/components/rules/rule-editor.tsx` (`ModalPage`, like `template-form.tsx`), with `formik` like the other
forms. Sections, top to bottom:

1. **Name**, **Description**, **Enabled** (`Switch`), **Priority** (`NumberInput`, with help text "Lower
   numbers are checked first. For each channel, the first matching rule wins.").
2. **When**:
   - Resource type `Select` (Order, Customer, Password reset token).
   - Message types `ComboBox selectionMode="multiple"`, options from `MESSAGE_TYPES_BY_RESOURCE`, labelled with
     the phase 2 `messageTypeLabel`. Types with a dedicated data profile are listed first under "With their own
     template variables".
   - If any selected type is not in the listening settings: a warning `Alert` and a `Checkbox` "Also start
     listening to these message types" (checked by default). On save, update the listening settings and the
     Subscription with the phase 2 save flow.
   - Changing the trigger re-runs `validateCondition` with the new `fieldsFor(trigger)`. If conditions use
     fields that no longer exist, show the errors in the builder; do not delete them silently.
3. **If**: `<ConditionBuilder>` (the copied package from phase 4) with `fields={fieldsFor(trigger)}`,
   `enumOptions={{ orderStates: useOrderStates() }}`, translated `labels`, `errors` from `validateCondition`,
   and `trace` from the test panel. Below it, a short help text that explains the "missing value" column of the
   evaluation table (phase 1): "A condition on a value the order does not have is false, except *is not*, *is
   not one of* and *is not set*."
4. **Then**: one row per channel (Email, SMS), each with a `Checkbox` and a template picker. Reuse
   `src/components/mappings/template-picker.tsx`, filtered to templates of that channel for which
   `templateFitsTrigger(template.notification, trigger)` is true. Show why other templates are hidden ("3
   templates are for another notification"). At least one action is required.
5. **Test** (collapsible): see Step 6.

Footer: Save, Cancel, Delete (edit mode). Before saving, build the value and run `parseNotificationRule` on it;
if it fails, show the errors and do not save (the same round-trip trick as `buildMappingValue` in
`src/components/mappings/mapping-helpers.ts`). On a version conflict: "Someone else changed this rule. Reload
to see their changes."

**First rule while in mappings mode:** saving works, but the editor shows the mappings-mode banner so the
merchant knows the rule is not active yet.

## Step 6: the test panel

The test panel answers "what would the connector send for this message, and why?" using the **same** engine
code the connector runs.

1. **Choose the input**:
   - *Sample*: the shared samples (`src/shared/notifications/samples.ts`) for the trigger's first message type's
     profile.
   - *Real order* (Manage permission only, see Step 1): an order number input; load the order with GraphQL (`order(orderNumber: …)`), and its
     customer if it has one.
   - *Real customer* (Manage permission only): an email input; load with GraphQL `customers(where: "email=\"…\"")`.
   - For `OrderStateChanged`, `OrderShipmentStateChanged` and `OrderPaymentStateChanged`: two `Select`s "from"
     and "to" with the enum values. For `OrderStateTransition`: two `Select`s from `useOrderStates()`.
   - A `Checkbox` "Customer has given SMS consent". The consent field name is a connector setting the Merchant
     Center does not know, so the merchant states the assumption.
2. **Build the context** with the engine's `buildRuleContext`. For the recipients:
   - email: `order.customerEmail || customer.email`, exactly as `recipientsOf` in the connector (phase 3);
   - phone: `resolveRecipientPhone(customer, order)`. Add `notification-sender/src/sms/phone.ts` to
     `tools/sync-shared.mjs` (target `notification-manager/src/shared`) and add `libphonenumber-js` to
     `notification-manager/package.json` with the **same version** the connector uses. Check the bundle size
     difference with `npm run build` before and after; if it is large, import it lazily in the test panel only
     (the way `src/templates/preview.ts` loads `mjml-browser`).
3. **Run** `selectActions(allEnabledRules ∪ { the rule being edited, as edited }, context)`.
4. **Show**:
   - for the edited rule: matched or not, and the trace badges in the builder;
   - a table of every rule's result (`evaluations`): matched, not matched, not triggered, disabled;
   - the outcome per channel: "Email: template *Order confirmation* (rule *VIP orders*)" or "SMS: nothing (no
     rule matched)" or "SMS: skipped, no valid mobile number";
   - a link to preview the selected template with the test data (reuse the template preview).
5. Never send anything from the test panel, and never save the loaded order or customer anywhere.

## Step 7: switching modes

`src/components/rules/routing-actions.ts` (pure where possible, with tests):

- **Convert mappings to rules**: load mappings → `rulesFromMappings` → `ConfirmationDialog` listing the rules
  that will be created → save them → make sure their trigger types are in the listening settings → set routing
  mode to `rules` → notification "N rules created. Rules now decide what is sent." Mappings are **not**
  deleted, so switching back restores the previous behaviour.
  If saving any rule fails, stop before switching the mode and show which ones were saved.
- **Activate rules** (rules already exist): `ConfirmationDialog` "From now on, mappings are ignored. Only rules
  decide what is sent. Rules that are enabled: N." → set mode.
- **Switch back to mappings**: `ConfirmationDialog` → set mode `mappings`. Rules stay stored.

The mode change applies to the next message the connector receives (it reads the routing settings per message,
phase 3). No redeploy.

## Step 8: templates and listening pages

- **Template form** (`src/components/templates/template-form.tsx`): the notification `Select` becomes "Data"
  and lists the six notifications plus "Any order message" (`order-event`) and "Any customer message"
  (`customer-event`). The variable picker and preview work unchanged because they read the shared samples
  (phase 3 added samples for the generic profiles). Help text: "Templates for *Any order message* can be used by
  rules for any order message. Templates for a specific notification only by rules for its messages."
- **Listening page**: next to each message type, "Used by N rules" (link to the filtered rules list). Unticking
  a type used by enabled rules asks for confirmation: "These rules will stop receiving messages: …".

## Step 9: texts, permissions, tests

- All texts in `messages.ts` files; `npm run extract-intl`. Pass translated `labels` to `ConditionBuilder`.
- View permission: everything read-only (pass `isReadOnly` to the builder, hide Save and the mode buttons).
- Tests:
  - `rule-helpers.spec.ts`: statuses, sorting, `rulesFromMappings` (every case in Step 3).
  - `routing-actions.spec.ts`: convert stops before switching mode when a save fails.
  - Component tests with mocked hooks: the list renders statuses and the mode banner; the editor saves a valid
    rule, refuses an invalid one, warns about listening; the test panel shows "SMS: template X" for a sample
    with a mobile number and "SMS: skipped, no valid mobile number" without one.

## Suggested split into pull requests

1. Hooks, helpers, rules list (read-only) and mode banner.
2. Rule editor without the test panel, and the template form change.
3. Test panel, mode switching, listening page additions.

## Acceptance criteria

- [ ] A merchant can build the user's examples without help:
  - "On order created, if the order has a valid mobile number and SMS consent, send SMS template *Order SMS*";
  - "On order created, if the order has an email, send email template *Order confirmation*";
  - "On order state transition from `picking` to `shipped`, send email template *Shipped*".
- [ ] The test panel's result for a real order equals what the connector logs for the same order (check three
      orders in a development Project with the connector in rules mode).
- [ ] Converting mappings to rules sends exactly the same notifications as before for the six notifications
      (check by placing an order and triggering each message type before and after).
- [ ] Switching back to mappings restores the old behaviour without a redeploy.
- [ ] A View-only user can see everything and change nothing.
- [ ] All checks in the README "Before every push" pass.

## Rollback

Use **Switch back to mappings** (no deploy needed). Reverting the pull requests removes the pages; stored rules
and settings are then ignored by the connector only if the mode is `mappings`, so switch back first.
