// Source: packages/notification-rules. Copied into the apps by tools/sync-shared.mjs.
import { isChannel } from '../catalog/channels';
import type { Channel } from '../catalog/channels';
import { fieldsFor } from '../catalog/fields';
import { MESSAGE_TYPES_BY_RESOURCE, isSupportedResourceType } from '../catalog/message-types';
import type { SupportedResourceType } from '../catalog/message-types';
import { validateCondition } from '../conditions/validate';
import type { ConditionGroup } from '../conditions/condition';

/** Custom Object container. Keys are random UUIDs. */
export const RULES_CONTAINER = 'notification-rules';

export const TEMPLATE_KEY_PATTERN = /^[-_~.a-zA-Z0-9]{2,256}$/;

export const RULE_LIMITS = {
  nameMax: 100,
  descriptionMax: 500,
  priorityMin: 0,
  priorityMax: 10000,
  messageTypesMax: 20,
} as const;

export type RuleAction = { channel: Channel; templateKey: string };

export type NotificationRule = {
  schemaVersion: 1;
  /** 1-100 characters. */
  name: string;
  /** Up to 500 characters. */
  description?: string;
  enabled: boolean;
  /** Integer 0-10000. Lower runs first. Ties are broken by Custom Object key. */
  priority: number;
  trigger: {
    resourceTypeId: SupportedResourceType;
    /** 1-20 message types, all of `resourceTypeId`. */
    messageTypes: string[];
  };
  condition: ConditionGroup;
  /** 1 or 2 actions, at most one per channel. */
  actions: RuleAction[];
};

export type RuleParseResult = { ok: true; rule: NotificationRule } | { ok: false; errors: string[] };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isConditionShape = (value: unknown): value is ConditionGroup => {
  const check = (node: unknown, depth: number): boolean => {
    if (depth > 10 || !isObject(node) || typeof node.id !== 'string') return false;
    if (node.kind === 'comparison') return typeof node.field === 'string' && typeof node.operator === 'string';
    return (
      node.kind === 'group' &&
      (node.combinator === 'and' || node.combinator === 'or') &&
      Array.isArray(node.conditions) &&
      node.conditions.every((child) => check(child, depth + 1))
    );
  };
  return check(value, 1);
};

/** Validates a Custom Object value. Returns every error, not only the first. Never throws. */
export const parseNotificationRule = (value: unknown): RuleParseResult => {
  const errors: string[] = [];
  if (!isObject(value)) return { ok: false, errors: ['rule must be an object'] };
  if (value.schemaVersion !== 1) errors.push('schemaVersion must be 1');
  if (typeof value.name !== 'string' || value.name.trim() === '' || value.name.length > RULE_LIMITS.nameMax) {
    errors.push(`name must be 1-${RULE_LIMITS.nameMax} characters`);
  }
  if (
    value.description !== undefined &&
    (typeof value.description !== 'string' || value.description.length > RULE_LIMITS.descriptionMax)
  ) {
    errors.push(`description must be at most ${RULE_LIMITS.descriptionMax} characters`);
  }
  if (typeof value.enabled !== 'boolean') errors.push('enabled must be true or false');
  if (
    typeof value.priority !== 'number' ||
    !Number.isInteger(value.priority) ||
    value.priority < RULE_LIMITS.priorityMin ||
    value.priority > RULE_LIMITS.priorityMax
  ) {
    errors.push(`priority must be an integer from ${RULE_LIMITS.priorityMin} to ${RULE_LIMITS.priorityMax}`);
  }

  let trigger: NotificationRule['trigger'] | undefined;
  const rawTrigger = value.trigger;
  if (!isObject(rawTrigger) || !isSupportedResourceType(rawTrigger.resourceTypeId)) {
    errors.push('trigger.resourceTypeId is not a supported resource type');
  } else if (
    !Array.isArray(rawTrigger.messageTypes) ||
    rawTrigger.messageTypes.length < 1 ||
    rawTrigger.messageTypes.length > RULE_LIMITS.messageTypesMax
  ) {
    errors.push(`trigger.messageTypes must have 1-${RULE_LIMITS.messageTypesMax} entries`);
  } else {
    const resourceTypeId = rawTrigger.resourceTypeId;
    const allowed = MESSAGE_TYPES_BY_RESOURCE[resourceTypeId];
    const unknown = rawTrigger.messageTypes.filter(
      (type): boolean => typeof type !== 'string' || !allowed.includes(type)
    );
    if (unknown.length > 0) errors.push(`trigger.messageTypes has types that are not ${resourceTypeId} messages`);
    else trigger = { resourceTypeId, messageTypes: rawTrigger.messageTypes as string[] };
  }

  if (!isConditionShape(value.condition)) {
    errors.push('condition must be a condition group');
  } else if (trigger) {
    for (const error of validateCondition(value.condition, fieldsFor(trigger))) {
      errors.push(`condition ${error.id}: ${error.code}`);
    }
  }

  const actions = value.actions;
  if (!Array.isArray(actions) || actions.length < 1 || actions.length > 2) {
    errors.push('actions must have 1 or 2 entries');
  } else {
    const channels = new Set<string>();
    for (const action of actions) {
      if (!isObject(action) || !isChannel(action.channel)) {
        errors.push('every action needs a channel (email or sms)');
        continue;
      }
      if (channels.has(action.channel)) errors.push(`more than one ${action.channel} action`);
      channels.add(action.channel);
      if (typeof action.templateKey !== 'string' || !TEMPLATE_KEY_PATTERN.test(action.templateKey)) {
        errors.push(`${action.channel} action has an invalid templateKey`);
      }
    }
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, rule: value as unknown as NotificationRule };
};
