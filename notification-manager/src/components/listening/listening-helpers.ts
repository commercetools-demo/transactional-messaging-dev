import {
  MESSAGE_TYPES_BY_RESOURCE,
  toSubscriptionMessages,
  type ListeningSettings,
  type SupportedResourceType,
} from '../../shared/rules-engine';

const typesOf = (
  settings: ListeningSettings,
  resource: SupportedResourceType
): string[] =>
  settings.messages
    .filter((m) => m.resourceTypeId === resource)
    .flatMap((m) => m.types);

const withTypes = (
  settings: ListeningSettings,
  resource: SupportedResourceType,
  types: string[]
): ListeningSettings => {
  const catalog = MESSAGE_TYPES_BY_RESOURCE[resource];
  const unique = [...new Set(types)].filter((t) => catalog.includes(t)).sort();
  const others = settings.messages.filter((m) => m.resourceTypeId !== resource);
  // Never an empty `types` list: it would subscribe to every message of the resource.
  return {
    schemaVersion: 1,
    messages:
      unique.length > 0
        ? [...others, { resourceTypeId: resource, types: unique }]
        : others,
  };
};

export const isListening = (
  settings: ListeningSettings,
  resource: SupportedResourceType,
  type: string
) => typesOf(settings, resource).includes(type);

export const toggleType = (
  settings: ListeningSettings,
  resource: SupportedResourceType,
  type: string
): ListeningSettings => {
  const current = typesOf(settings, resource);
  return withTypes(
    settings,
    resource,
    current.includes(type)
      ? current.filter((t) => t !== type)
      : [...current, type]
  );
};

/** "All" lists every catalog type explicitly, never `types: []`. */
export const toggleResource = (
  settings: ListeningSettings,
  resource: SupportedResourceType,
  on: boolean
): ListeningSettings =>
  withTypes(
    settings,
    resource,
    on ? [...MESSAGE_TYPES_BY_RESOURCE[resource]] : []
  );

const splitCamel = (value: string) =>
  value.replace(/([a-z0-9])([A-Z])/g, '$1 $2');

const PREFIX: Record<SupportedResourceType, string> = {
  order: 'Order',
  customer: 'Customer',
  'customer-password-token': 'CustomerPasswordToken',
};

/** Splits camel case; strips the resource prefix only when every type of the resource has it. */
export const messageTypeLabel = (
  type: string,
  resource: SupportedResourceType
): string => {
  const prefix = PREFIX[resource];
  const all = MESSAGE_TYPES_BY_RESOURCE[resource];
  const strip =
    all.length > 1 &&
    all.every((t) => t.startsWith(prefix)) &&
    type.length > prefix.length;
  return splitCamel(strip ? type.slice(prefix.length) : type);
};

const flatten = (
  messages: ReadonlyArray<{
    resourceTypeId: string;
    types?: readonly string[] | null;
  }>
) =>
  new Set(
    messages.flatMap((m) =>
      (m.types ?? []).map((t) => `${m.resourceTypeId}:${t}`)
    )
  );

/** Types the saved settings add to, or remove from, what the live Subscription delivers. */
export const diff = (
  settings: ListeningSettings,
  live: ReadonlyArray<{
    resourceTypeId: string;
    types?: readonly string[] | null;
  }>
): { added: string[]; removed: string[] } => {
  const wanted = flatten(toSubscriptionMessages(settings));
  const current = flatten(live);
  return {
    added: [...wanted].filter((t) => !current.has(t)).sort(),
    removed: [...current].filter((t) => !wanted.has(t)).sort(),
  };
};
