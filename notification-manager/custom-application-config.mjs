// No imports: Connect evaluates this file with Node inside the container, where importing
// TypeScript sources is not reliable.

/**
 * Same derivation as entryPointUriPathToPermissionKeys from @commercetools-frontend/application-shell/ssr.
 * Keep the two in step (see src/permission-keys.spec.ts).
 */
export const toPermissionKeys = (uriPath) => {
  const resource = uriPath
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
  return { View: `View${resource}`, Manage: `Manage${resource}` };
};

const PERMISSIONS = toPermissionKeys(
  process.env.ENTRY_POINT_URI_PATH ?? 'placeholder'
);

/** @type {import('@commercetools-frontend/application-config').ConfigOptionsForCustomApplication} */
const config = {
  name: 'Transactional Messaging',
  entryPointUriPath: '${env:ENTRY_POINT_URI_PATH}',
  cloudIdentifier: '${env:CLOUD_IDENTIFIER}',
  env: {
    development: {
      // Development only. Connect never sets this, so it is read from the local environment.
      initialProjectKey:
        process.env.INITIAL_PROJECT_KEY ?? 'set-INITIAL_PROJECT_KEY-in-env',
    },
    production: {
      applicationId: '${env:CUSTOM_APPLICATION_ID}',
      url: '${env:APPLICATION_URL}',
    },
  },
  oAuthScopes: {
    view: ['view_key_value_documents', 'view_states'],
    manage: ['manage_key_value_documents', 'manage_subscriptions'],
  },
  headers: {
    csp: {
      // The application calls only the commercetools APIs, which the Merchant Center allows already.
      'connect-src': [],
      // The template preview compiles Handlebars in the browser, which needs eval.
      'script-src': ["'unsafe-inline'", "'unsafe-eval'"],
    },
  },
  icon: '${path:@commercetools-frontend/assets/application-icons/rocket.svg}',
  mainMenuLink: {
    defaultLabel: 'Transactional messaging',
    labelAllLocales: [],
    permissions: [PERMISSIONS.View],
  },
  submenuLinks: [
    {
      uriPath: 'rules',
      defaultLabel: 'Rules',
      labelAllLocales: [],
      permissions: [PERMISSIONS.View],
    },
    {
      uriPath: 'templates',
      defaultLabel: 'Templates',
      labelAllLocales: [],
      permissions: [PERMISSIONS.View],
    },
    {
      uriPath: 'mappings',
      defaultLabel: 'Mappings',
      labelAllLocales: [],
      permissions: [PERMISSIONS.View],
    },
    {
      uriPath: 'listening',
      defaultLabel: 'Listening',
      labelAllLocales: [],
      permissions: [PERMISSIONS.View],
    },
    {
      uriPath: 'localizations',
      defaultLabel: 'Localizations',
      labelAllLocales: [],
      permissions: [PERMISSIONS.View],
    },
  ],
};

export default config;
