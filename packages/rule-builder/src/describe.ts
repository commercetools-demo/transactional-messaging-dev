import type { Comparison, ConditionGroup, ConditionNode, FieldDefinition } from './engine';
import { VALUE_KIND } from './engine';
import { formatCents } from './cents';
import { mergeLabels, type RuleBuilderLabels } from './labels';

const joinList = (items: string[], or: string) =>
  items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} ${or} ${items[items.length - 1]}`;

const describeComparison = (c: Comparison, fields: readonly FieldDefinition[], labels: RuleBuilderLabels): string => {
  const definition = fields.find((f) => f.path === c.field);
  const name = definition?.label ?? c.field;
  const operator = labels.operators[c.operator];
  const kind = VALUE_KIND[c.operator];
  if (kind === 'none' || c.value === undefined) return `${name} ${operator}`;
  const show = (v: string | number) => (definition?.unit === 'cents' && typeof v === 'number' ? formatCents(v) : String(v));
  const value = Array.isArray(c.value) ? joinList(c.value.map(show), labels.or) : show(c.value);
  return `${name} ${operator} ${value}`;
};

const describeNode = (node: ConditionNode, fields: readonly FieldDefinition[], labels: RuleBuilderLabels, nested: boolean): string =>
  node.kind === 'comparison' ? describeComparison(node, fields, labels) : describeGroup(node, fields, labels, nested);

const describeGroup = (
  group: ConditionGroup,
  fields: readonly FieldDefinition[],
  labels: RuleBuilderLabels,
  nested: boolean
): string => {
  if (group.conditions.length === 0) return labels.emptyGroup;
  const joiner = ` ${group.combinator === 'and' ? labels.and : labels.or} `;
  const body = group.conditions.map((n) => describeNode(n, fields, labels, true)).join(joiner);
  const wrapped = group.negate ? `${labels.not} (${body})` : nested && group.conditions.length > 1 ? `(${body})` : body;
  return wrapped;
};

/** A readable sentence for a condition tree, for example "Phone is set and (Country is one of DE or AT)". */
export const describeCondition = (
  group: ConditionGroup,
  fields: readonly FieldDefinition[],
  labels: Partial<RuleBuilderLabels> = {}
): string => describeGroup(group, fields, mergeLabels(labels), false);
