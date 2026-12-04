# How transactional-messaging works

This document explains how the connector is built: what each piece is, which commercetools resources it rests on, the trade-offs it makes, and what to change before you rely on it. It is the companion to the [README](./README.md) and the guides it lists, such as [Deployment](./docs/deployment.md) for installation and configuration.

## What we built

| Piece | What it is | Where to see it |
|---|---|---|
| notification-sender | A Connect `event` application. It receives commercetools Messages through a Subscription, renders the mapped template, and sends email through SendGrid or Resend and SMS through Twilio. | [`notification-sender/`](./notification-sender) |
| notification-manager | A Merchant Center custom application with three pages: **Templates** (MJML email, SMS text, reusable parts, live preview), **Mappings** (which template each notification sends, on or off) and **Localizations** (translated texts). | Merchant Center → Transactional messaging; [`notification-manager/`](./notification-manager) |
| Custom Objects | Templates, parts, mappings and translations, all stored in your Project. | The Merchant Center pages above, or the [Custom Objects API](https://docs.commercetools.com/api/projects/custom-objects) |
| Subscription | `transactional-messaging-subscription`, created by the sender's post-deploy script. | The [Subscriptions API](https://docs.commercetools.com/api/projects/subscriptions) |

## The one thing to understand

> **Templates live in your Project, and the connector fills them in itself. The email provider only delivers finished HTML.**

Everything else follows from that:

- Switching between SendGrid and Resend is a configuration change. Templates, mappings and translations stay as they are.
- The Merchant Center preview can use the exact code that renders the real message, so the preview shows what is sent.
- No provider template features are needed, and none limit the templates. Resend's own templates, for example, support only flat placeholders ([Resend Templates](https://resend.com/docs/dashboard/templates/introduction)); these templates use loops, conditions and nested translations.
- Nothing but the connector and the Merchant Center needs to run: there is no service between the Merchant Center and the templates.

Rules follow from the same idea. A rule is data in your Project (a Custom Object) that the connector evaluates itself, with the same engine code the Merchant Center uses for its test panel, so the test panel shows what the connector will choose. The engine lives in `packages/notification-rules` and is copied into both apps by `tools/sync-shared.mjs`, because Connect builds each application in isolation.

## How a message becomes an email and an SMS

1. **A commercetools Message is delivered.** The Subscription lists exactly the message types the connector handles (`CustomerCreated`, `CustomerPasswordTokenCreated`, `OrderCreated`, `OrderImported`, `OrderStateChanged`, `OrderStateTransition`, `OrderShipmentStateChanged`, `ReturnInfoAdded`, `ReturnInfoSet`). Messages must be enabled for the Project ([Messages](https://docs.commercetools.com/api/projects/messages)); otherwise the Subscription exists but receives nothing.
2. **The message is a trigger, not the data.** The connector reads the resource ID and fetches the current order or customer from the API. A change made by the connector's own API client is acknowledged and ignored, so minting a token cannot trigger another notification.
3. **The context is built.** Each message type has a handler that produces the template variables (order number, line items, shipping address, state, token and so on) and the recipients (email address, mobile number). Registration creates an email verification token when the address is not verified yet; a password reset uses the token in the message and mints one only when the message carries none.
4. **Translations are loaded.** The texts of the translation set `transactional-emails` for this message type are resolved in the customer's or order's language, falling back to the Project languages, and passed as `messages`.
5. **Each channel runs on its own.** For email, then SMS: find the mapping `<notification>-<channel>`; skip if it is missing, disabled, or from an earlier version; check the provider is configured, there is a recipient and, for SMS, consent; load the one template the mapping points to; render it; send.
6. **The acknowledgement is decided from the outcomes** (see [Delivery and retries](#delivery-and-retries)).

### Rendering

[`render-email.ts`](./notification-sender/src/notifications/render-email.ts) and [`render-sms.ts`](./notification-sender/src/sms/render-sms.ts) use an isolated Handlebars instance:

| Part | How it is rendered |
|---|---|
| Email subject | Plain text, no HTML escaping, whitespace collapsed to one line. |
| Email body | The stored HTML, with values HTML-escaped (`{{value}}`); `{{{value}}}` inserts a value as it is. |
| SMS | Plain text, no escaping, cut at Twilio's 1,600-character limit. |

A missing variable renders as empty. A template that does not compile fails that channel permanently and is logged as `template-render-failed`. The Merchant Center imports generated copies of these files (see [Reading the code](#reading-the-code)), so the preview and the connector cannot disagree.

### Delivery and retries

Subscriptions deliver at least once and without a guaranteed order ([Subscriptions](https://docs.commercetools.com/api/projects/subscriptions)). Email has no transactional "sent exactly once" with any provider, so the connector picks which failure it prefers:

| Outcome | Response | Effect |
|---|---|---|
| At least one channel sent | 204 | Acknowledged. A channel that failed transiently is logged at `error` and **not** retried, so the channel that worked is never sent twice. |
| Nothing sent, at least one transient failure (network, timeout, 429, 5xx) | 503 | Redelivered. |
| Nothing sent, failures permanent or channels skipped | 204 | Acknowledged; retrying cannot help. |
| Message the connector does not handle, or a resource that no longer exists | 200 | Acknowledged. |

Each provider call has a 4-second budget, inside the event's acknowledgement window. With Resend, every send carries an `Idempotency-Key` derived from the commercetools message ID, so a redelivered message is not sent twice within Resend's 24-hour window ([Resend idempotency keys](https://resend.com/docs/dashboard/emails/idempotency-keys)). SendGrid has no equivalent, so a redelivery after a timed-out but accepted send can produce a second email.

## How templates are modelled

| Custom Object container | Key | Value |
|---|---|---|
| `notification-templates` | A random UUID, generated by the Merchant Center | Email: `name`, `notification`, `subject`, `mjml`, `html`. SMS: `name`, `notification`, `text`. Schema in [`notification-template.ts`](./notification-sender/src/templates/notification-template.ts). |
| `notification-template-parts` | A slug of the part's name, fixed at creation; also its include path | `name`, `notification`, `mjml` |
| `notification-mappings` | `<notification>-<channel>`, for example `order-confirmation-email` | `notification`, `channel`, `enabled`, `templateKey` (schema 3). Schema in [`notification-mapping.ts`](./notification-sender/src/mappings/notification-mapping.ts). |
| `notification-rules` | A random UUID | `name`, `enabled`, `priority`, `trigger` (resource type and message types), `condition` (a tree of comparisons), `actions` (a template per channel). Schema in [`rule.ts`](./packages/notification-rules/src/rules/rule.ts). Used in rules mode. |
| `transactional-messaging-settings` | `listening`, `routing` | The message types the Subscription carries, and the routing mode (`mappings` or `rules`). |
| `localizations` | `transactional-emails` | One entry per message type, each with keyed texts translated per language |

All of these use [Custom Objects](https://docs.commercetools.com/api/projects/custom-objects), so they need no Types and no extension of platform resources. The Merchant Center writes them; the connector only reads them.

**Email templates carry two copies of the content.** `mjml` is what the author edits, with parts kept as `<mj-include>` tags. `html` is the compiled result with every part copied in, and is what the connector sends. Compiling happens in the browser when the template is saved, so the connector never needs an MJML compiler.

**Parts are resolved at save time, not at send time.** A part is a reusable MJML block bound to one notification. The Merchant Center replaces each `<mj-include path="<key>.mjml" />` with the part's MJML before compiling, recursively, and refuses missing parts and loops. When a part is saved, every template that includes it (directly or through another part) is compiled and saved again.

**Template keys are random.** Two templates may share a name, and renaming one never changes its key, so a mapping keeps pointing at it.

## What each surface is made of

### notification-sender (Connect event application)

| Feature | Built on |
|---|---|
| Receiving notifications | A [Subscription](https://docs.commercetools.com/api/projects/subscriptions) on Messages, created and updated in place by the post-deploy script; the destination comes from Connect |
| Current order and customer data | The Orders and Customers APIs, fetched by ID from the message |
| Verification and password reset tokens | The email verification and password reset token endpoints of the [Customers API](https://docs.commercetools.com/api/projects/customers) |
| Templates, mappings, translations | Custom Objects, read on every message |
| Project languages for translation fallback | The Project resource |
| Email | SendGrid Mail Send, or the Resend Emails API through `fetch` (no SDK) |
| SMS | Twilio Messaging, authenticated with an API key |
| SMS consent | An optional boolean Custom Field on the Customer, or on the Order for guests |
| Deployment checks | The post-deploy script validates the configuration and the provider credentials, and prints the reason to the Connect log when it fails |

### notification-manager (Merchant Center custom application)

| Page | What it does | Built on |
|---|---|---|
| Templates | MJML editor with live preview in sample data, variable picker, part picker, SMS segment count, default designs per notification | Custom Objects `notification-templates` and `notification-template-parts`; `mjml-browser` |
| Mappings | One mapping per notification and channel, template dropdown filtered by type, enable switch; flags mappings from earlier versions as **Needs a template** | Custom Objects `notification-mappings` |
| Localizations | Translation sets, one group of texts per message type, each text translated per Project language | Custom Object `localizations` / `transactional-emails` |

The application needs the View permission to open and Manage to change anything. It reads and writes through the Merchant Center's own API access (`view_key_value_documents`, `manage_key_value_documents`) and calls no other service.

## Where everything runs

| What | Where |
|---|---|
| notification-sender | A Connect event deployment in your Project's region |
| notification-manager | Hosted by Connect at the application URL it assigns; opened inside the Merchant Center |
| Data | Your commercetools Project (Custom Objects); nothing is stored elsewhere |
| Email | SendGrid (global or EU data residency) or Resend |
| SMS | Twilio |

Connect creates one API client for the sender from the scopes in [`connect.yaml`](./connect.yaml): `manage_customers` (read customers, create tokens), `view_orders`, `view_states`, `manage_key_value_documents`, `view_project_settings`, `manage_subscriptions`. The sender now only reads Custom Objects, so `view_key_value_documents` would be enough; the broader scope is kept for compatibility with existing deployments.

## Decisions worth knowing about

| Decision | What it costs |
|---|---|
| Templates are stored in the Project, not with the email provider | Templates made in SendGrid's or Resend's own editors are not used; each template must be created in the Merchant Center. Provider-side template analytics and versioning are not available. |
| The connector renders templates itself | Every send carries the full HTML. Handlebars helpers that SendGrid provides (for example its date and comparison helpers) are not available; only built-in Handlebars helpers are. |
| Compiled HTML is stored next to the MJML | A part change only reaches templates that are saved again. The Merchant Center does this automatically when a part is saved, but a part edited through the API directly does not update the templates. |
| Retry only when nothing was sent | A channel that failed transiently while the other one sent is not retried. It is logged at `error` with the message ID for follow-up. |
| Mappings and templates are read on every message | A few extra API reads per message, in return for changes applying to the next message without a deployment or cache. |
| A key for the email provider that is not chosen fails the deployment | Switching providers means removing the old key, not only adding the new one. |
| SMS consent is opt-in by configuration | With `SMS_CONSENT_CUSTOM_FIELD` unset, the connector does not check consent, and the merchant is responsible for having it. |

## What is real and what is sample

| Area | Real | Sample or simplified |
|---|---|---|
| Sending | Real email through SendGrid or Resend and real SMS through Twilio, to the order's or customer's address and mobile number | No bounce, complaint or delivery-status handling; those stay in the provider's dashboard |
| Data in messages | Fetched from your Project for every message | The message payload itself is never trusted |
| Merchant Center preview | Uses the connector's renderer and your translations | Uses a built-in sample order and customer, not live data from your Project |
| Default templates | Six email designs and six SMS texts that render with every variable | A single generic design; replace it with your brand |
| Translations | Read from your Project and resolved per language | When the translation set does not exist, built-in texts are used, in en-US, en-GB, de-DE, fr-FR, es-ES, it-IT, nl-NL and pt-PT |
| Order status and shipping updates | Sent on every state change | No per-state filter; disable the mapping, or extend the handler, to send only some |

## Before production

| Area | Change | Keep |
|---|---|---|
| Templates | Replace the default designs with your brand, and create the parts (header, footer) you reuse | The split between `mjml` (edited) and `html` (sent), and resolving parts at save time |
| Email deliverability | Verify your sending domain with the provider (SPF, DKIM); consider Resend for its idempotency keys | The provider as a pure delivery step, so it can be swapped |
| Duplicate sends | If duplicates matter, record sent message IDs (for example in a Custom Object) before sending, and skip known ones | The per-channel acknowledgement rules |
| SMS | Set `SMS_CONSENT_CUSTOM_FIELD` and populate that field from your consent flow | Consent checked before the template is even loaded |
| Monitoring | Alert on log lines with `status: failed` and on 503 rates | Log lines that carry IDs only, never personal data |
| Scopes | Narrow `manage_key_value_documents` to `view_key_value_documents` in `connect.yaml` for new deployments | One API client, owned by Connect |
| Rules | Rules cannot read order lines beyond SKUs, or look anything up outside the message; add fields to the catalog (`fields.ts`) and the context builder when you need more | Evaluating on a context built from the re-fetched resource, never the message alone |
| Mappings mode | Remove it once every deployment uses rules (a major version) | A single, tested path from message to template |

## Reading the code

| Looking for | Start at |
|---|---|
| The event endpoint and acknowledgement | [`notification-sender/src/controllers/event.controller.ts`](./notification-sender/src/controllers/event.controller.ts) |
| One handler per message type | [`notification-sender/src/handlers/`](./notification-sender/src/handlers) |
| Mapping resolution, rendering and sending per channel | [`notification-sender/src/notifications/dispatch.ts`](./notification-sender/src/notifications/dispatch.ts) |
| Template and mapping schemas | [`notification-sender/src/templates/notification-template.ts`](./notification-sender/src/templates/notification-template.ts), [`notification-sender/src/mappings/notification-mapping.ts`](./notification-sender/src/mappings/notification-mapping.ts) |
| Email providers | [`notification-sender/src/providers/`](./notification-sender/src/providers) |
| Configuration rules | [`notification-sender/src/utils/config.utils.ts`](./notification-sender/src/utils/config.utils.ts) |
| Subscription and deployment checks | [`notification-sender/src/connector/`](./notification-sender/src/connector) |
| The template editor and preview | [`notification-manager/src/components/templates/template-form.tsx`](./notification-manager/src/components/templates/template-form.tsx), [`notification-manager/src/templates/preview.ts`](./notification-manager/src/templates/preview.ts) |
| Parts and include resolution | [`notification-manager/src/templates/parts.ts`](./notification-manager/src/templates/parts.ts) |
| Code shared by both applications | Edited in `notification-sender/src` and copied into `notification-manager/src/shared` by [`tools/sync-shared.mjs`](./tools/sync-shared.mjs) |
