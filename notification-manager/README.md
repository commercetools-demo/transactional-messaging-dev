# notification-manager

The Merchant Center custom application of transactional-messaging. Merchants use it to design **Templates** (email as MJML and SMS as text, plus reusable MJML parts, all stored in the Project), choose the template each notification sends in **Mappings**, and manage **Localizations**: translated texts, grouped by message type, used as `{{messages.<name>}}`. It is built with React 19, [Nimbus](https://docs.commercetools.com/merchant-center-customizations/development/nimbus) and the Merchant Center application kit. [Deployment](../docs/deployment.md) describes how it is deployed with Connect, and [Templates, mappings and translations](../docs/templates.md) how merchants use it.

## Local development

Local development needs a Merchant Center session. Use the development setup of the custom application:

```bash
cd notification-manager
npm ci
cp .env.example .env     # CUSTOM_APPLICATION_ID, ENTRY_POINT_URI_PATH, CLOUD_IDENTIFIER and INITIAL_PROJECT_KEY
npm run start:dev        # the development server opens the Merchant Center
```

`APPLICATION_URL` is needed only for `npm run start:prod:local`; Connect sets it in a deployment.

The application needs the **View** permission to open, and **Manage** to change templates and localizations. Without Manage, every form is read-only.

| Script | What it does |
|---|---|
| `npm run start:dev` | Development server with the Merchant Center session. |
| `npm run build` | Production build (`public/`). |
| `npm start` | Builds the HTML and serves it on port 8080, as Connect does. |
| `npm test` | Unit tests. |
| `npm run typecheck`, `npm run lint` | Checks. |
| `npm run extract-intl` | Regenerates `src/i18n/data/core.json` from the messages. |

## Notes

- Everything the application edits is a Custom Object, read by the connector: templates in `notification-templates` (email: subject, MJML and compiled HTML; SMS: text), parts in `notification-template-parts`, mappings in `notification-mappings`, and translations in `localizations`. Only the translation set with the key `transactional-emails` is read by the connector.
- The application talks only to the commercetools API. There is no other service to run.
- Parts (reusable MJML that templates pull in with `<mj-include>`) are resolved before the MJML is compiled, and saving a part recompiles and saves the templates that use it.
- The preview renders with the connector's own renderer (`src/shared/notifications/render-email.ts`), so it shows what is sent.
- `src/shared/` holds generated copies of the renderers, the notification keys, the template and mapping schemas, the rules engine (`rules-engine/`) and the condition builder (`rule-builder/`). Don't edit them here. Edit them in `notification-sender/src`, `packages/notification-rules` or `packages/rule-builder`, then run `npm run sync:shared` from the repository root.
- Don't add `@commercetools-uikit` packages. The application uses Nimbus only.
