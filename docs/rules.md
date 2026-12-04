# Rules

Rules decide which template is sent for which commercetools message, and under which conditions. They replace
[mappings](./templates.md#templates-and-mappings) when the connector is in **rules mode**. Mappings mode, the
default, is deprecated and will be removed in a future major version.

Rules are managed in Merchant Center → Transactional messaging → **Rules**. Each rule is stored as a Custom Object
in the container `notification-rules`.

## What a rule is

A rule has:

- **When**: a resource type (order, customer, password reset token) and one or more message types, for example
  `OrderStateChanged`.
- **If**: a condition, a tree of comparisons joined by *all*, *any* or *none*, up to 3 levels deep and 50
  comparisons. An empty condition always matches.
- **Then**: one template per channel (at most one email and one SMS).
- A **priority** (lower runs first, 0 to 10000) and an **enabled** switch.

## How the connector chooses

For every message the connector fetches the resource, builds the values listed under [Fields](#fields), and
evaluates the rules in priority order (ties are broken by the rule's key).

- **First match per channel.** The first enabled rule whose trigger contains the message type and whose condition
  matches decides the email template. The first such rule that has an SMS action decides the SMS template. Two
  matching rules can therefore each win a different channel.
- A rule that matches but has no action for a channel does not stop a later rule from providing that channel.
- **Recipients and consent are checked after the choice.** No email address means no email; no valid mobile number
  means no SMS; with `SMS_CONSENT_CUSTOM_FIELD` set, no consent means no SMS. Rules can also test
  `recipient.smsConsent`, but the check is always made, whatever the rules say.
- A template is sent only if it fits the message: a template for a *data profile* fits a trigger when every message
  type of the trigger produces that profile, or when it is the resource's generic profile
  (see [Templates](./templates.md#data-profiles)). A rule whose template does not fit shows **Template does not fit**
  and the connector skips it with `template-not-for-message`.

## Fields

Conditions compare these fields. The table is generated from the code (`node tools/gen-rule-docs.mjs`).

<!-- generated:fields -->
| Field | Path | Type | Applies to | Values |
|---|---|---|---|---|
| Message type | `message.type` | string | `order`, `customer`, `customer-password-token` |  |
| Email address | `recipient.email` | string | `order`, `customer`, `customer-password-token` |  |
| Mobile number | `recipient.phone` | string | `order`, `customer`, `customer-password-token` |  |
| Has SMS consent | `recipient.smsConsent` | boolean | `order`, `customer`, `customer-password-token` |  |
| Previous order state | `change.from` | enum | `OrderStateChanged` | `Open`, `Confirmed`, `Complete`, `Cancelled` |
| New order state | `change.to` | enum | `OrderStateChanged` | `Open`, `Confirmed`, `Complete`, `Cancelled` |
| Previous order workflow state | `change.from` | enum | `OrderStateTransition` | the Project’s order States (by key) |
| New order workflow state | `change.to` | enum | `OrderStateTransition` | the Project’s order States (by key) |
| Previous shipment state | `change.from` | enum | `OrderShipmentStateChanged` | `Shipped`, `Delivered`, `Ready`, `Pending`, `Delayed`, `Partial`, `Backorder`, `Canceled` |
| New shipment state | `change.to` | enum | `OrderShipmentStateChanged` | `Shipped`, `Delivered`, `Ready`, `Pending`, `Delayed`, `Partial`, `Backorder`, `Canceled` |
| Previous payment state | `change.from` | enum | `OrderPaymentStateChanged` | `BalanceDue`, `Failed`, `Pending`, `CreditOwed`, `Paid` |
| New payment state | `change.to` | enum | `OrderPaymentStateChanged` | `BalanceDue`, `Failed`, `Pending`, `CreditOwed`, `Paid` |
| Order number | `order.orderNumber` | string | `order` |  |
| Order state | `order.orderState` | enum | `order` | `Open`, `Confirmed`, `Complete`, `Cancelled` |
| Shipment state | `order.shipmentState` | enum | `order` | `Shipped`, `Delivered`, `Ready`, `Pending`, `Delayed`, `Partial`, `Backorder`, `Canceled` |
| Payment state | `order.paymentState` | enum | `order` | `BalanceDue`, `Failed`, `Pending`, `CreditOwed`, `Paid` |
| Order workflow state | `order.stateKey` | enum | `order` | the Project’s order States (by key) |
| Order total | `order.totalCentAmount` | number (amount in cents; the builder takes decimals) | `order` |  |
| Currency | `order.currencyCode` | string | `order` |  |
| Order country | `order.country` | string | `order` |  |
| Store key | `order.storeKey` | string | `order` |  |
| Origin | `order.origin` | enum | `order` | `Customer`, `Merchant`, `Quote` |
| Is a guest order | `order.isGuest` | boolean | `order` |  |
| Order locale | `order.locale` | string | `order` |  |
| Shipping country | `order.shippingCountry` | string | `order` |  |
| Billing country | `order.billingCountry` | string | `order` |  |
| Number of line items | `order.lineItemCount` | number | `order` |  |
| SKUs | `order.skus` | stringList | `order` |  |
| Email is verified | `customer.isEmailVerified` | boolean | `customer`, `customer-password-token` |  |
| Customer locale | `customer.locale` | string | `customer`, `customer-password-token` |  |
| Store keys | `customer.storeKeys` | stringList | `customer`, `customer-password-token` |  |
<!-- /generated:fields -->

Order and customer **Custom Fields** can also be used, as `order.custom.<name>` and `customer.custom.<name>`
(letters, digits, `_` and `-`, up to 64 characters). Their type is chosen in the builder.

## Operators

<!-- generated:operators -->
| Field type | Operators |
|---|---|
| string | `equals`, `notEquals`, `in` (list), `notIn` (list), `contains`, `startsWith`, `isSet`, `isNotSet` |
| enum | `equals`, `notEquals`, `in` (list), `notIn` (list), `isSet`, `isNotSet` |
| number | `equals`, `notEquals`, `greaterThan`, `greaterThanOrEqual`, `lessThan`, `lessThanOrEqual`, `isSet`, `isNotSet` |
| boolean | `isTrue`, `isFalse` |
| stringList | `containsAny` (list), `containsAll` (list), `containsNone` (list), `isEmpty`, `isNotEmpty` |
<!-- /generated:operators -->

### A missing value

A field can be missing: the order has no shipping address, a customer has no mobile number, a Custom Field was never
set. A missing value is `undefined`, `null` or an empty string. The operators behave like this:

| Operator | When the field is missing |
|---|---|
| `isSet` / `isNotSet` | false / **true** |
| `equals`, `in`, `contains`, `startsWith` | false |
| `notEquals`, `notIn` | **true** |
| `greaterThan`, `greaterThanOrEqual`, `lessThan`, `lessThanOrEqual` | false (a value that is not a number is also false) |
| `isTrue` / `isFalse` | false / false (only a real boolean matches) |
| `containsAny`, `containsAll` | false |
| `containsNone`, `isEmpty` | **true** |
| `isNotEmpty` | false |

An *all* group with no conditions is true, an *any* group with none is false. *None* inverts *any*.

## Rules mode and mappings mode

The connector reads `transactional-messaging-settings/routing`. Without it, or with `mode: "mappings"`, it works as
before and ignores rules. In the Merchant Center:

- **Convert mappings to rules** creates one rule per notification that has a mapping, with no condition, so that
  switching modes keeps today's behaviour. A notification with at least one enabled mapping keeps only its enabled
  channels; one with none enabled becomes a disabled rule. Mappings are kept. The conversion also adds the message
  types to [Listening](#listening) and only then switches to rules mode, so a failure leaves mappings mode in place.
- **Activate rules** switches the mode without converting.
- **Switch back to mappings** is always available. Rules stay stored.

## Listening

The connector only receives message types that are on the Subscription. In rules mode those come from
Merchant Center → **Listening**, stored in `transactional-messaging-settings/listening`, not from the deployment.
A rule for a type the connector does not listen to shows **Not listening**; the rule editor offers to start
listening when you save. Until you save Listening once, the deployment uses the message types of version 2.

## Examples

1. **SMS and email for orders.** Two rules, `OrderCreated`:
   *SMS*: `recipient.phone` is set and `recipient.smsConsent` is true → SMS template *Order SMS*; *Email*: `recipient.email` is set → email template
   *Order confirmation*. (The recipient checks run anyway, so with no conditions the same happens, only quietly.)
2. **VIP.** Rule A, priority 10, `OrderCreated`, `order.totalCentAmount` greater than 500.00 → *VIP confirmation*.
   Rule B, priority 20, no condition → *Order confirmation*. Orders over 500.00 take A; the rest fall to B.
3. **Picking to shipped.** `OrderStateTransition`, `change.from` equals `picking` and `change.to` equals `shipped`
   (workflow state keys) → *Shipped* for email and SMS.
4. **Delayed shipments in one store.** `OrderShipmentStateChanged`, `change.to` equals `Delayed` and
   `order.storeKey` equals `de-store` → *Delay notice*.
5. **Any failed payment.** `OrderPaymentStateChanged` (no dedicated profile), `change.to` equals `Failed` → a
   template for the generic profile *Any order message*.

## Troubleshooting

Look for the log line `Rules evaluated` (rule keys that matched, the selected template per channel, and the keys of
invalid rules) and for the outcome lines. See [Operations](./operations.md#logs).

| Outcome | Meaning and what to do |
|---|---|
| `skipped`, `no-rule` | No enabled rule matched for the channel. Use the test panel in the rule editor. Check **Not listening**, the priority order and the *missing value* table. |
| `skipped`, `template-not-for-message` | The chosen template is for a different notification than the message produces. Pick a template that fits, or one for the generic profile. |
| `skipped`, `no-recipient` | The order or customer has no email address or no valid mobile number. |
| `skipped`, `no-consent` | `SMS_CONSENT_CUSTOM_FIELD` is set and not true. |
| An invalid rule | A stored rule that fails validation is skipped and listed under `invalidRules`. Open it in the Merchant Center, or delete it. |

The test panel in the rule editor runs the connector's own selection on a message you describe. It does not look
up a real order or customer, so conditions on order and customer fields see missing values there.
