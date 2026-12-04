// Source: packages/notification-rules. Copied into the apps by tools/sync-shared.mjs.
import type { Channel } from '../catalog/channels';
import { evaluateCondition } from '../conditions/evaluate';
import type { ComparisonTrace } from '../conditions/evaluate';
import type { RuleContext } from '../context/rule-context';
import type { NotificationRule } from './rule';

export type StoredRule = { key: string; rule: NotificationRule };

export type RuleEvaluation = {
  key: string;
  /** 'not-triggered' when the message type is not in the trigger, 'disabled' when switched off. */
  result: 'matched' | 'not-matched' | 'not-triggered' | 'disabled';
  trace?: ComparisonTrace[];
};

export type ActionSelection = { channel: Channel; ruleKey: string; templateKey: string };

const compareRules = (a: StoredRule, b: StoredRule) =>
  a.rule.priority - b.rule.priority || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);

/**
 * First match per channel (decision D2): rules sorted by priority, then key. The first matching rule with an
 * email action decides the email; the first matching rule with an SMS action decides the SMS. Every rule is
 * still evaluated so `evaluations` shows each result.
 */
export const selectActions = (
  rules: readonly StoredRule[],
  context: RuleContext
): { selections: ActionSelection[]; evaluations: RuleEvaluation[] } => {
  const selections: ActionSelection[] = [];
  const evaluations: RuleEvaluation[] = [];
  const taken = new Set<Channel>();
  for (const { key, rule } of [...rules].sort(compareRules)) {
    if (!rule.trigger.messageTypes.includes(context.message.type)) {
      evaluations.push({ key, result: 'not-triggered' });
      continue;
    }
    if (!rule.enabled) {
      evaluations.push({ key, result: 'disabled' });
      continue;
    }
    const { matched, trace } = evaluateCondition(rule.condition, context);
    evaluations.push({ key, result: matched ? 'matched' : 'not-matched', trace });
    if (!matched) continue;
    for (const action of rule.actions) {
      if (taken.has(action.channel)) continue;
      taken.add(action.channel);
      selections.push({ channel: action.channel, ruleKey: key, templateKey: action.templateKey });
    }
  }
  return { selections, evaluations };
};
