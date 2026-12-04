# @commercetools-labs/notification-rules

Message catalog, rule schema and condition evaluator. The connector (`notification-sender`) and the Merchant
Center app (`notification-manager`) run the same code, so the Merchant Center's "test this rule" result is what
the connector will do.

The `src` folder is **copied** into both apps by `npm run sync:shared` (Connect builds each app alone and cannot
resolve a workspace dependency). Edit it here only; never edit the generated copies.

Rules for `src/`: no npm dependencies, only type-only imports from `@commercetools/platform-sdk`, relative
imports without extensions, no `console`, `process` or `window`.

## What is in it

| Folder | Contents |
|---|---|
| `catalog/message-types.ts` | Supported resource types (`order`, `customer`, `customer-password-token`) and their message types |
| `catalog/data-profiles.ts` | Which template variables a message type produces; `templateFitsTrigger` |
| `catalog/fields.ts` | The fields a condition can test (`FIELDS`, `fieldsFor`) |
| `conditions/` | Condition tree types, `validateCondition`, `evaluateCondition`, `readPath` |
| `context/rule-context.ts` | `RuleContext` and `buildRuleContext`: the flat object conditions are evaluated against |
| `rules/` | `NotificationRule`, `parseNotificationRule`, `selectActions` |

## Rule schema

Stored as a Custom Object in container `notification-rules`, key a random UUID.

```json
{
  "schemaVersion": 1,
  "name": "SMS when the order has a mobile number",
  "enabled": true,
  "priority": 10,
  "trigger": { "resourceTypeId": "order", "messageTypes": ["OrderCreated"] },
  "condition": {
    "kind": "group", "id": "g1", "combinator": "and",
    "conditions": [{ "kind": "comparison", "id": "c1", "field": "recipient.phone", "operator": "isSet" }]
  },
  "actions": [{ "channel": "sms", "templateKey": "order-confirmation-sms" }]
}
```

- Lower `priority` runs first; ties are broken by Custom Object key.
- **First match per channel:** the first matching rule with an email action decides the email, the first
  matching rule with an SMS action decides the SMS.
- An empty `and` group matches every message.
- Limits: depth 3, 50 comparisons, strings 256 characters, lists 100 entries, 1 to 20 message types, 1 or 2
  actions (one per channel).

## Fields

Defined in `catalog/fields.ts`; `fieldsFor(trigger)` lists those that exist for a trigger. The `change.from` and
`change.to` fields exist only when the rule has a single state-change message type. Custom Fields are
`order.custom.<name>` and `customer.custom.<name>` with a `fieldType` on the comparison.

## Evaluation: a missing value

A value is missing when it is `undefined`, `null` or `''`.

| Operator | Field missing | Otherwise |
|---|---|---|
| `isSet` / `isNotSet` | false / true | true / false |
| `equals` | false | strict equality; strings are case-sensitive |
| `notEquals` | **true** | strict inequality |
| `in` / `notIn` | false / **true** | value is / is not in the list |
| `contains` / `startsWith` | false | `includes` / `startsWith` |
| `greaterThan` … `lessThanOrEqual` | false | numeric comparison; a non-number is false |
| `isTrue` / `isFalse` | false / false | `=== true` / `=== false` |
| `containsAny` / `containsAll` | false | at least one / every listed value is in the field's list |
| `containsNone` | **true** | no listed value is in the field's list |
| `isEmpty` / `isNotEmpty` | true / false | length is 0 / greater than 0 |
| `and` group | | every child matches (empty: true) |
| `or` group | | at least one child matches (empty: false) |
| `negate: true` | | the group's result inverted |

So "country is not DE" also matches an order without a country.

## Develop

```bash
npm install && npm test && npm run typecheck && npm run lint
```
