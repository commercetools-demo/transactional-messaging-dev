# Deployment

How to install the connector with commercetools Connect, the configuration it takes, and the API scopes it uses. To move an existing installation to a new version, see [Upgrading](./upgrading.md).

## Prerequisites

- A commercetools Project.
- For email, one of:
  - a Twilio SendGrid account with a verified sender and an API key with the Mail Send permission, or
  - a Resend account with a verified domain and an API key (sending access is enough).
- For SMS, optionally: a Twilio account with an API key and a Messaging Service. A single sender phone number also works.
- Node.js 22 or 24 for local development.

## Install with Connect

1. Create a connector from this repository in the Connect section of your Project. Follow the [Connect documentation](https://docs.commercetools.com/connect).
2. Register the Merchant Center custom application **first**, so its ID is available for the deployment. See [Merchant Center custom applications](https://docs.commercetools.com/merchant-center-customizations/custom-applications).
3. Deploy the connector with the configuration below.
4. Point the custom application URL at the deployment, and install it in the Merchant Center.

Connect creates the API client from the scopes in `connect.yaml`, and creates the Subscription on deployment.

## Configuration

These are the keys in [connect.yaml](../connect.yaml). The configuration is set in the Connect deployment. `CLOUD_IDENTIFIER` is declared once under `inheritAs.configuration` and shared by the applications.

| Key | Application | Secured | Required | Description |
|---|---|---|---|---|
| `DEFAULT_LOCALE` | notification-sender | no | yes (default `en-US`) | Locale used when neither the customer nor the order has one. Used to format dates and prices. |
| `EMAIL_PROVIDER` | notification-sender | no | no (default `sendgrid`) | `sendgrid` or `resend`. Set only the matching API key below. |
| `SENDER_EMAIL_ADDRESS` | notification-sender | no | to enable email | Sender address: a verified sender in SendGrid, or an address on a verified domain in Resend. |
| `SENDGRID_API_KEY` | notification-sender | yes | to enable email with SendGrid | SendGrid API key with the Mail Send permission. Checked at deployment. |
| `SENDGRID_DATA_RESIDENCY` | notification-sender | no | no (default `global`) | SendGrid only. `global`, or `eu` for SendGrid EU regional subusers. It must match the account the key belongs to. |
| `RESEND_API_KEY` | notification-sender | yes | to enable email with Resend | Resend API key (`re_…`). Checked at deployment; with a full-access key, the sender's domain must also be verified in Resend. |
| `TWILIO_ACCOUNT_SID` | notification-sender | no | to enable SMS | Twilio Account SID (`AC…`). |
| `TWILIO_API_KEY_SID` | notification-sender | yes | to enable SMS | Twilio API Key SID (`SK…`). Checked at deployment. |
| `TWILIO_API_KEY_SECRET` | notification-sender | yes | to enable SMS | Twilio API Key secret. |
| `TWILIO_MESSAGING_SERVICE_SID` | notification-sender | no | one of this or `TWILIO_FROM_NUMBER` for SMS | Messaging Service SID (`MG…`). Recommended. |
| `TWILIO_FROM_NUMBER` | notification-sender | no | one of this or `TWILIO_MESSAGING_SERVICE_SID` for SMS | Sender number in E.164, for example `+15551234567`. |
| `SMS_CONSENT_CUSTOM_FIELD` | notification-sender | no | no | Name of a boolean Custom Field on Customer (or Order, for guests). When set, an SMS is sent only if it is `true`. See [SMS consent](./templates.md#sms-consent). |
| `CUSTOM_APPLICATION_ID` | notification-manager | no | yes | The ID shown when you register the custom application. |
| `ENTRY_POINT_URI_PATH` | notification-manager | no | yes | Entry point path chosen when you register the custom application. It must be globally unique, for example `<company>-transactional-messaging`. |
| `CLOUD_IDENTIFIER` | shared | no | yes (default `gcp-eu`) | Cloud Region of your Project, for example `gcp-eu`, `gcp-us`, `aws-eu`. |

Connect sets the application URL of notification-manager (`APPLICATION_URL`) and the `CTP_*` API client itself; they are not in `connect.yaml`.

Every channel is optional, but at least one must be complete:

- **Email:** `SENDER_EMAIL_ADDRESS` and the key of the chosen provider (`SENDGRID_API_KEY`, or `RESEND_API_KEY` with `EMAIL_PROVIDER=resend`).
- **SMS:** the three Twilio credentials and a sender. Leave all Twilio settings empty to turn SMS off.

A partly configured channel, or a key for the provider that is not chosen, stops the deployment, and the post-deploy log names the key.

## Scopes

Connect grants the notification-sender these scopes through `inheritAs.apiClient`:

| Scope | Why |
|---|---|
| `manage_customers` | Read the customer, and create the email verification token on registration. Creates a password reset token only when the message does not carry one. |
| `view_orders` | Re-fetch the order from the message. |
| `view_states` | Resolve the names of custom order states. |
| `manage_key_value_documents` | Read the templates, mappings and translations from Custom Objects. |
| `view_project_settings` | Read the project languages, for localized text. |
| `manage_subscriptions` | Create and update the Subscription during deployment. |

The Merchant Center custom application uses these scopes:

| Scope | Why |
|---|---|
| `view_key_value_documents` | View permission: read templates, mappings, rules and settings. |
| `manage_key_value_documents` | Manage permission: edit them. |
| `view_states` | Show the Project's order States (by name) when building rule conditions. Added in version 3. |
| `manage_subscriptions` | Manage permission: apply the Listening settings to the Subscription. |

Merchants with the Manage permission can edit templates, mappings, rules and translations.

## Settings Custom Objects

Version 3 stores settings in the container `transactional-messaging-settings`:

| Key | What |
|---|---|
| `listening` | The message types the connector listens to. Not created by the deployment: until someone saves Merchant Center → Listening, the deployment uses the version 2 list. After that, **Listening is the source of truth**: each deployment applies the stored list to the Subscription. |
| `routing` | `mode`: `mappings` (default, also when absent) or `rules`. |

Rules are in the container `notification-rules`.
