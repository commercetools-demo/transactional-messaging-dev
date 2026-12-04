# Operations

How the connector behaves when providers fail, what it logs, and how to investigate or resend a notification.

## Delivery behaviour

Each message is processed once per delivery. The email and SMS channels are sent independently.

- **Both channels fail transiently** (network error, timeout, HTTP 429 or 5xx from the email provider or Twilio): the connector responds 503, and the broker redelivers. A message the provider accepted but whose response timed out can be sent twice. This is at-least-once delivery.
- **One channel sends and the other fails transiently:** the connector responds 204. The failed channel is **not** retried, so it is logged at `error` with the message ID so an operator can follow up. This is at-most-once for that channel.
- **Permanent failures** (for example an invalid phone number, an opted-out recipient, a rejected email request, or a mapping whose template was deleted) are logged and not retried. Retrying cannot help, and an endless retry would block the queue.
- **Provider timeouts** are set inside the acknowledgement window of the event (about 10 seconds).
- **Resend** receives an idempotency key derived from the commercetools message, so a redelivered message is not sent twice by Resend within 24 hours. SendGrid has no equivalent.

If the email provider or Twilio is down, messages are retried while nothing has been delivered for that message. Messages that were delivered by one channel are not sent again.


## Logs

The connector writes one log line per channel outcome, with these fields:

| Field | Meaning |
|---|---|
| `messageId` | ID of the commercetools message. |
| `resourceId` | ID of the order or customer. |
| `notification` | Notification key, for example `order-confirmation`. |
| `channel` | `email` or `sms`. |
| `status` | `sent`, `skipped` or `failed`. |
| `reason` | Why a channel was skipped or failed: `no-template` (no mapping), `no-rule` (rules mode: no enabled rule matched for the channel), `template-not-for-message` (rules mode: the chosen template is for another notification),  `disabled`, `mapping-outdated` (a mapping from an earlier version, see [Upgrading](./upgrading.md)), `template-missing`, `template-invalid`, `no-recipient` (the order or customer has no email address for email, or no valid mobile or phone number for SMS; the other channel still runs), `no-consent`, `channel-not-configured`, `template-render-failed`, or the provider status, for example `SendGrid responded 401`. |
| `providerId` | Twilio message SID, for `sent` SMS messages. |

In rules mode, the connector also writes one `Rules evaluated` line per message with `matched` (keys of the rules that matched), `selections` (channel, rule key and template key) and `invalidRules` (keys of stored rules that failed validation). Rules appear by key, the Custom Object key shown in the Merchant Center rule URL, never by condition values.

Logs never contain email addresses, phone numbers, names, tokens or message bodies.

Deployment logs are available in the Connect section of your Project. See the [Connect documentation](https://docs.commercetools.com/connect).

## Poison messages

A message that cannot be processed, for example an invalid envelope or a message about an order that no longer exists, is acknowledged and logged. It is never retried endlessly. Find it by searching the logs for `messageId`.

## Replay

The connector stores no messages. To send a notification again, trigger the business event again (for example, change the order state), or send the message yourself through your email provider or Twilio. A replay sends the message again, including to a customer who already received it.
