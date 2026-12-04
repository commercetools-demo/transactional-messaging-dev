// Source: packages/notification-rules. Copied into the apps by tools/sync-shared.mjs.

/** Key in SETTINGS_CONTAINER ('transactional-messaging-settings'). */
export const ROUTING_KEY = 'routing';

export type RoutingSettings = { schemaVersion: 1; mode: 'mappings' | 'rules' };

/** No object, or an invalid one: today's behaviour. */
export const DEFAULT_ROUTING: RoutingSettings = { schemaVersion: 1, mode: 'mappings' };

export const parseRoutingSettings = (value: unknown): RoutingSettings | undefined => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined;
  const { schemaVersion, mode } = value as { schemaVersion?: unknown; mode?: unknown };
  if (schemaVersion !== 1 || (mode !== 'mappings' && mode !== 'rules')) return undefined;
  return { schemaVersion: 1, mode };
};
