import { LIMITS, OPERATORS_BY_TYPE, VALUE_KIND } from './engine';
import type { Comparison, ConditionGroup, ConditionNode, FieldDefinition, FieldType, Operator } from './engine';

const mapGroups = (group: ConditionGroup, fn: (g: ConditionGroup) => ConditionGroup): ConditionGroup => {
  const mapped: ConditionGroup = {
    ...group,
    conditions: group.conditions.map((node) => (node.kind === 'group' ? mapGroups(node, fn) : node)),
  };
  return fn(mapped);
};

const withChildren = (root: ConditionGroup, groupId: string, edit: (c: ConditionNode[]) => ConditionNode[]) =>
  mapGroups(root, (g) => (g.id === groupId ? { ...g, conditions: edit(g.conditions) } : g));

export const addComparison = (root: ConditionGroup, groupId: string, comparison: Comparison): ConditionGroup =>
  withChildren(root, groupId, (c) => [...c, comparison]);

export const addGroup = (root: ConditionGroup, parentId: string, group: ConditionGroup): ConditionGroup =>
  withChildren(root, parentId, (c) => [...c, group]);

export const updateNode = (
  root: ConditionGroup,
  id: string,
  patch: Partial<Comparison> | Partial<ConditionGroup>
): ConditionGroup => {
  const apply = (node: ConditionNode): ConditionNode =>
    node.id === id ? ({ ...node, ...patch, kind: node.kind, id: node.id } as ConditionNode) : node;
  const mapped = mapGroups(root, (g) => ({ ...g, conditions: g.conditions.map(apply) }));
  return root.id === id ? (apply(mapped) as ConditionGroup) : mapped;
};

/** The root cannot be removed. */
export const removeNode = (root: ConditionGroup, id: string): ConditionGroup =>
  mapGroups(root, (g) => ({ ...g, conditions: g.conditions.filter((node) => node.id !== id) }));

/** 1 for the root, 2 for a group inside it, and so on. -1 when the id is not in the tree. */
export const depthOf = (root: ConditionGroup, id: string): number => {
  const walk = (group: ConditionGroup, depth: number): number => {
    if (group.id === id) return depth;
    for (const node of group.conditions) {
      if (node.id === id) return depth + 1;
      if (node.kind === 'group') {
        const found = walk(node, depth + 1);
        if (found !== -1) return found;
      }
    }
    return -1;
  };
  return walk(root, 1);
};

/** A group at depth `maxDepth` cannot hold another group. */
export const canAddGroup = (root: ConditionGroup, groupId: string): boolean => {
  const depth = depthOf(root, groupId);
  return depth !== -1 && depth < LIMITS.maxDepth;
};

export const countComparisons = (group: ConditionGroup): number =>
  group.conditions.reduce((n, node) => n + (node.kind === 'group' ? countComparisons(node) : 1), 0);

export const canAddComparison = (root: ConditionGroup): boolean => countComparisons(root) < LIMITS.maxComparisons;

export const newGroup = (id: string): ConditionGroup => ({ kind: 'group', id, combinator: 'and', conditions: [] });

/** The type of a field, or of a custom field the author declared. */
export const typeOf = (comparison: Comparison, fields: readonly FieldDefinition[]): FieldType | undefined =>
  fields.find((f) => f.path === comparison.field)?.type ?? comparison.fieldType;

/** A fresh comparison for a field: first operator of its type, no value. */
export const newComparison = (field: FieldDefinition, id: string): Comparison => ({
  kind: 'comparison',
  id,
  field: field.path,
  operator: OPERATORS_BY_TYPE[field.type][0],
});

export const newCustomComparison = (path: string, fieldType: FieldType, id: string): Comparison => ({
  kind: 'comparison',
  id,
  field: path,
  fieldType,
  operator: OPERATORS_BY_TYPE[fieldType][0],
});

/** Keeps the value when the kind is unchanged; single to list wraps it, list to single takes the first item. */
export const changeOperator = (comparison: Comparison, operator: Operator): Comparison => {
  const before = VALUE_KIND[comparison.operator];
  const after = VALUE_KIND[operator];
  const { value, ...rest } = comparison;
  const next: Comparison = { ...rest, operator };
  if (after === 'none' || value === undefined) return next;
  if (before === after) return { ...next, value };
  if (after === 'list') return typeof value === 'string' && value !== '' ? { ...next, value: [value] } : next;
  if (Array.isArray(value)) return value.length > 0 ? { ...next, value: value[0] } : next;
  return next;
};

/** Keeps operator and value when the type is the same; otherwise starts over for the new field. */
export const changeField = (comparison: Comparison, field: FieldDefinition, previousType?: FieldType): Comparison => {
  const { value: _value, fieldType: _fieldType, ...rest } = comparison;
  if (previousType === field.type && field.type !== 'enum') {
    return { ...comparison, field: field.path, fieldType: undefined } as Comparison;
  }
  return { ...rest, field: field.path, operator: OPERATORS_BY_TYPE[field.type][0] };
};
