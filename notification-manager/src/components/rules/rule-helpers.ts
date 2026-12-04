import {
  DEFAULT_LISTENING,
  PROFILE_BY_MESSAGE_TYPE,
  emptyCondition,
  resourceTypeOf,
  templateFitsTrigger,
  type ListeningSettings,
  type NotificationRule,
  type RuleAction,
  type StoredRule,
  type SupportedResourceType,
} from '../../shared/rules-engine';
import type { NotificationMapping } from '../../shared/mappings/notification-mapping';
import type { NotificationKey } from '../../shared/notifications/keys';
import type { StoredTemplate } from '../../hooks/use-templates';

export type RuleStatus =
  | 'ok'
  | 'invalid'
  | 'not-listening'
  | 'template-missing'
  | 'template-does-not-fit';

export const isListeningTo = (
  listening: ListeningSettings,
  resourceTypeId: SupportedResourceType,
  type: string
): boolean =>
  listening.messages.some(
    (m) => m.resourceTypeId === resourceTypeId && m.types.includes(type)
  );

/** What is wrong with a rule, if anything. A rule with no problem is ['ok']. */
export const ruleStatuses = (input: {
  rule: NotificationRule;
  listening: ListeningSettings;
  templates: readonly StoredTemplate[];
}): RuleStatus[] => {
  const { rule, listening, templates } = input;
  const statuses = new Set<RuleStatus>();
  const { trigger } = rule;
  if (
    trigger.messageTypes.some(
      (type) => !isListeningTo(listening, trigger.resourceTypeId, type)
    )
  ) {
    statuses.add('not-listening');
  }
  for (const action of rule.actions) {
    const found = templates.find((t) => t.key === action.templateKey);
    if (!found) statuses.add('template-missing');
    else if (!templateFitsTrigger(found.template.notification, trigger))
      statuses.add('template-does-not-fit');
  }
  return statuses.size === 0 ? ['ok'] : [...statuses];
};

/** The order the connector evaluates rules in: priority, then key. */
export const sortRules = <
  T extends { key: string; rule: { priority: number } }
>(
  rules: readonly T[]
): T[] =>
  [...rules].sort(
    (a, b) =>
      a.rule.priority - b.rule.priority ||
      (a.key < b.key ? -1 : a.key > b.key ? 1 : 0)
  );

/** Highest priority plus 10, so there is room in between. */
export const nextPriority = (
  rules: ReadonlyArray<{ rule: { priority: number } }>
): number =>
  rules.length === 0
    ? 100
    : Math.max(...rules.map((r) => r.rule.priority)) + 10;

export const emptyRule = (newId: () => string): NotificationRule => ({
  schemaVersion: 1,
  name: '',
  enabled: false,
  priority: 100,
  trigger: { resourceTypeId: 'order', messageTypes: ['OrderCreated'] },
  condition: emptyCondition(newId()),
  actions: [],
});

/** A copy for editing: disabled, with a new name, and new ids inside the condition. */
export const duplicateRule = (
  rule: NotificationRule,
  copySuffix = ' (copy)'
): NotificationRule => ({
  ...rule,
  name: `${rule.name}${copySuffix}`.slice(0, 100),
  enabled: false,
});

/** Swaps the priorities of a rule and its neighbour; returns the two changed rules, or none at the edge. */
export const movePriority = (
  sorted: readonly StoredRule[],
  key: string,
  direction: -1 | 1
): StoredRule[] => {
  const index = sorted.findIndex((r) => r.key === key);
  const other = sorted[index + direction];
  if (index === -1 || !other) return [];
  const a = sorted[index];
  if (a.rule.priority !== other.rule.priority) {
    return [
      { key: a.key, rule: { ...a.rule, priority: other.rule.priority } },
      { key: other.key, rule: { ...other.rule, priority: a.rule.priority } },
    ];
  }
  // Equal priorities are ordered by key, so separate them by one step.
  const step = direction === -1 ? -1 : 1;
  const priority = Math.min(10000, Math.max(0, a.rule.priority + step));
  return [{ key: a.key, rule: { ...a.rule, priority } }];
};

const mappingTypes = (notification: NotificationKey): string[] =>
  Object.entries(PROFILE_BY_MESSAGE_TYPE)
    .filter(([, profile]) => profile === notification)
    .map(([type]) => type);

/**
 * One rule per notification with a mapping, so that switching the mode keeps today's behaviour.
 * A rule cannot switch off a single action, so a notification with one enabled mapping keeps only that action.
 */
export const rulesFromMappings = (
  mappings: readonly NotificationMapping[],
  newId: () => string,
  nameOf: (notification: NotificationKey) => string
): NotificationRule[] => {
  const notifications = [...new Set(mappings.map((m) => m.notification))];
  return notifications.flatMap((notification, index) => {
    const own = mappings.filter((m) => m.notification === notification);
    const enabledOwn = own.filter((m) => m.enabled);
    const used = enabledOwn.length > 0 ? enabledOwn : own;
    const types = mappingTypes(notification);
    const resourceTypeId = types[0] ? resourceTypeOf(types[0]) : undefined;
    if (!resourceTypeId) return [];
    const actions: RuleAction[] = used.map((m) => ({
      channel: m.channel,
      templateKey: m.templateKey,
    }));
    return [
      {
        schemaVersion: 1 as const,
        name: nameOf(notification),
        enabled: enabledOwn.length > 0,
        priority: 1000 + index * 10,
        trigger: { resourceTypeId, messageTypes: types },
        condition: emptyCondition(newId()),
        actions,
      },
    ];
  });
};

/** Listening settings that also include the trigger's message types. */
export const withTriggerTypes = (
  listening: ListeningSettings,
  trigger: NotificationRule['trigger']
): ListeningSettings => {
  const others = listening.messages.filter(
    (m) => m.resourceTypeId !== trigger.resourceTypeId
  );
  const current =
    listening.messages.find((m) => m.resourceTypeId === trigger.resourceTypeId)
      ?.types ?? [];
  const types = [...new Set([...current, ...trigger.messageTypes])].sort();
  return {
    schemaVersion: 1,
    messages: [...others, { resourceTypeId: trigger.resourceTypeId, types }],
  };
};

export const defaultListening = DEFAULT_LISTENING;
