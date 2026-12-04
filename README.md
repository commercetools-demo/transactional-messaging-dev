# transactional-messaging

> This is a commercetools-labs project: freely available and shared as-is, and it is unsupported, so commercetools support does not cover it. See [SUPPORT.md](./SUPPORT.md).

Send the messages a shop owes its customers (order confirmations, shipping and status updates, return notices, welcome and password reset emails) by email through Twilio SendGrid or Resend and by SMS through Twilio, straight from your commercetools Project.

It is for commercetools teams who want transactional email and SMS without building the plumbing or asking a developer for every wording change. A Connect application listens to commercetools messages and sends the notification. A Merchant Center application gives merchandisers the rest: they design email templates in MJML with a live preview and sample data, write SMS texts, reuse blocks such as headers and footers across templates, choose which template each notification uses, switch channels on or off, and translate the texts, all without a deployment.

When it runs, a customer who places an order gets a confirmation email with their line items and shipping address, in their language, and an SMS if they gave a mobile number and you enabled SMS.

## How it works

```mermaid
flowchart LR
  subgraph project["commercetools Project"]
    resources["Orders and customers"]
    subscription["Subscription<br/>transactional-messaging-subscription"]
    subgraph objects["Custom Objects"]
      templates["notification-templates<br/>email HTML and MJML, SMS text"]
      parts["notification-template-parts<br/>reusable MJML blocks"]
      mappings["notification-mappings<br/>template per notification and channel"]
      rules["notification-rules<br/>conditions and templates"]
      settings["transactional-messaging-settings<br/>listening, routing mode"]
      translations["localizations<br/>translated texts"]
    end
  end

  manager["Merchant Center app<br/>notification-manager<br/>Rules, Listening, Templates, Mappings, Localizations"]
  sender["Connect event app<br/>notification-sender<br/>re-fetch, fill in, send"]
  sendgrid["SendGrid"]
  resend["Resend"]
  twilio["Twilio"]
  customer(("Customer"))

  resources -- "Messages" --> subscription --> sender
  manager -- "writes" --> templates & parts & mappings & rules & settings & translations
  parts -. "copied in on save" .-> templates
  sender -- "reads" --> mappings & rules & settings & templates & translations
  sender -- "re-fetches" --> resources
  sender -- "email, one of" --> sendgrid & resend
  sender -- "SMS" --> twilio
  sendgrid & resend & twilio --> customer
```

Templates live in your Project, not with the email provider, so switching between SendGrid and Resend is a configuration change: the templates, mappings and translations stay as they are.

[FEATURES.md](./FEATURES.md) explains the design in depth: how a message becomes an email and an SMS, how templates are modelled, the trade-offs, and what to change before production.

## What it sends

By default, each notification is triggered by the commercetools messages below. With [rules](./docs/rules.md) you choose the message types, the conditions and the template yourself. Subscriptions deliver these at least once and without ordering.

| Notification | Triggered by | Sent to |
|---|---|---|
| Customer registration | `CustomerCreated` | the customer |
| Password reset | `CustomerPasswordTokenCreated` | the customer |
| Order confirmation | `OrderCreated`, `OrderImported` | the customer |
| Order status update | `OrderStateChanged`, `OrderStateTransition` | the customer |
| Shipping update | `OrderShipmentStateChanged` | the customer |
| Return / refund | `ReturnInfoAdded`, `ReturnInfoSet` | the customer |

**In mappings mode, order status and shipping updates are sent on every state transition.** To send only some transitions, use a rule with a condition on the previous and new state.

SMS is billed by Twilio per segment. The Merchant Center shows an estimate of the segments for each message.

## Documentation

| Topic | Document | What's in it |
|---|---|---|
| Deployment | [docs/deployment.md](./docs/deployment.md) | Prerequisites, installing with Connect, every configuration key, API scopes |
| Rules | [docs/rules.md](./docs/rules.md) | Conditions, fields, operators, examples, troubleshooting |
| Templates and translations | [docs/templates.md](./docs/templates.md) | Templates, parts, mappings, translations, template variables, SMS consent |
| Operations | [docs/operations.md](./docs/operations.md) | Delivery and retry behaviour, logs, failed messages, resending |
| Upgrading | [docs/upgrading.md](./docs/upgrading.md) | Breaking changes and what to do before deploying a new version |
| Development | [docs/development.md](./docs/development.md) | Running and testing locally, shared code, the checks |
| How it works | [FEATURES.md](./FEATURES.md) | The design: data model, rendering, trade-offs, what to change before production |
| notification-sender | [notification-sender/README.md](./notification-sender/README.md) | The Connect event application: scripts, endpoints, code layout |
| notification-manager | [notification-manager/README.md](./notification-manager/README.md) | The Merchant Center application: local setup, scripts |

## Quick start

1. Register the Merchant Center custom application, so its ID is available for the deployment.
2. Create a connector from this repository in Connect, and deploy it with your email provider key, sender address and, optionally, the Twilio settings. See [Deployment](./docs/deployment.md).
3. Point the custom application at the deployment's URL and install it.
4. In Merchant Center → Transactional messaging, create a template for each notification you want to send, and map it under **Mappings**. See [Templates, mappings and translations](./docs/templates.md).

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md). Questions and support expectations are in [SUPPORT.md](./SUPPORT.md).

## License

MIT. See [LICENSE](./LICENSE).
