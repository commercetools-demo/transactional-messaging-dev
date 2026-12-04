// Source: packages/notification-rules. Copied into the apps by tools/sync-shared.mjs.
import type { FieldType } from '../catalog/fields';

export type Operator =
  | 'equals'
  | 'notEquals'
  | 'in'
  | 'notIn'
  | 'contains'
  | 'startsWith'
  | 'greaterThan'
  | 'greaterThanOrEqual'
  | 'lessThan'
  | 'lessThanOrEqual'
  | 'isSet'
  | 'isNotSet'
  | 'isTrue'
  | 'isFalse'
  | 'containsAny'
  | 'containsAll'
  | 'containsNone'
  | 'isEmpty'
  | 'isNotEmpty';

export const OPERATORS_BY_TYPE: Readonly<Record<FieldType, readonly Operator[]>> = {
  string: ['equals', 'notEquals', 'in', 'notIn', 'contains', 'startsWith', 'isSet', 'isNotSet'],
  enum: ['equals', 'notEquals', 'in', 'notIn', 'isSet', 'isNotSet'],
  number: [
    'equals',
    'notEquals',
    'greaterThan',
    'greaterThanOrEqual',
    'lessThan',
    'lessThanOrEqual',
    'isSet',
    'isNotSet',
  ],
  boolean: ['isTrue', 'isFalse'],
  stringList: ['containsAny', 'containsAll', 'containsNone', 'isEmpty', 'isNotEmpty'],
};

/** What value an operator takes. */
export const VALUE_KIND: Readonly<Record<Operator, 'none' | 'single' | 'list'>> = {
  equals: 'single',
  notEquals: 'single',
  in: 'list',
  notIn: 'list',
  contains: 'single',
  startsWith: 'single',
  greaterThan: 'single',
  greaterThanOrEqual: 'single',
  lessThan: 'single',
  lessThanOrEqual: 'single',
  isSet: 'none',
  isNotSet: 'none',
  isTrue: 'none',
  isFalse: 'none',
  containsAny: 'list',
  containsAll: 'list',
  containsNone: 'list',
  isEmpty: 'none',
  isNotEmpty: 'none',
};

export type Comparison = {
  kind: 'comparison';
  /** Stable id, so the React builder can key list items. */
  id: string;
  field: string;
  operator: Operator;
  value?: string | number | string[];
  /** Only for Custom Fields, whose type is not in the catalog. */
  fieldType?: FieldType;
};

export type ConditionGroup = {
  kind: 'group';
  id: string;
  combinator: 'and' | 'or';
  /** Inverts the group: "none of" / "not all of". */
  negate?: boolean;
  conditions: Array<Comparison | ConditionGroup>;
};

export type ConditionNode = Comparison | ConditionGroup;

export const LIMITS = { maxDepth: 3, maxComparisons: 50, maxStringLength: 256, maxListLength: 100 } as const;

export const emptyCondition = (id: string): ConditionGroup => ({
  kind: 'group',
  id,
  combinator: 'and',
  conditions: [],
});
