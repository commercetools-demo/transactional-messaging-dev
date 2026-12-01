# Upgrading

Breaking changes between versions, and what to do before you deploy a new one.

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
