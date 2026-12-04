# Upgrading

Breaking changes between versions, and what to do before you deploy a new one.

## From version 2.0.x

Nothing changes when you deploy: the connector stays in **mappings mode** and sends what version 2 sent. With no `transactional-messaging-settings/listening` object, the deployment uses the message types version 2 listened to, so the Subscription's messages are unchanged. There is no `routing` object, which means mappings mode.

To move to rules:

1. Open Merchant Center → Rules and choose **Convert mappings to rules**. This creates one rule per notification, adds their message types to Listening and switches to rules mode. Mappings are kept.
2. Place an order and change a shipment state to check that the same notifications are sent.
3. To go back, choose **Switch back to mappings**. Rules stay stored.

Notes:

- The custom application needs the new scope `view_states`. Merchant Center asks for it when the new version is installed; see [Deployment](./deployment.md#scopes).
- Listening is now managed in the Merchant Center. Once you have saved it there, each deployment applies that list to the Subscription instead of the built-in one.
- Mappings mode is deprecated and will be removed in a future major version.

## From version 1.0.x of this connector

Templates moved from SendGrid into your Project. These changes are breaking:

- The template-api application is removed. Connect may not let you redeploy a deployment after an application is removed from the connector; if it refuses, create a new deployment and delete the old one. The leftover Custom Object `transactional-messaging / template-api` can be deleted.
- Existing templates in SendGrid are not used any more. Recreate them in Merchant Center → Templates. The editor starts from the default designs for each notification.
- Every mapping must point to one of the new templates. Until then it shows **Needs a template** in Merchant Center → Mappings, and the connector logs `mapping-outdated` and sends nothing for it. Open the mapping, pick the template and save.
- SMS no longer needs `SENDGRID_API_KEY`.

## From sendgrid-integration

These changes are breaking. Plan the switch before you deploy.

- The application is renamed: `mail-sender` is now `notification-sender`, with the endpoint `/notificationSender`.
- `EMAIL_PROVIDER_API_KEY` is now `SENDGRID_API_KEY`.
- The `CTP_*` keys are removed. Connect provides the API client through `inheritAs.apiClient`.
- The Subscription key is `transactional-messaging-subscription`. **Undeploy the old connector first, or both will send each message.**
- Password reset tokens minted by the connector now expire after 60 minutes.
- The `*_TEMPLATE_ID` settings are removed. Templates and mappings are managed in the Merchant Center, and a notification without an email mapping sends no email. **Before you deploy, create a template and an email mapping for each notification you send.**
- The `templates/` command-line tool is gone. Its MJML designs and SMS texts are the defaults in the Merchant Center Templates form.
