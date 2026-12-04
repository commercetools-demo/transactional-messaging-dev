// Source: packages/notification-rules. Copied into the apps by tools/sync-shared.mjs.
import type { RuleContext } from '../context/rule-context';
import type { Comparison, ConditionGroup } from './condition';
import { readPath } from './path';

export type ComparisonTrace = { id: string; matched: boolean };
export type EvaluationResult = { matched: boolean; trace: ComparisonTrace[] };

const isMissing = (value: unknown): boolean => value === undefined || value === null || value === '';
const asList = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const asValueList = (value: Comparison['value']): unknown[] => (Array.isArray(value) ? value : []);

/**
 * How each operator treats a missing field (undefined, null or ''):
 *
 * - isSet false / isNotSet true
 * - equals false; notEquals TRUE; in false; notIn TRUE; contains, startsWith false
 * - greaterThan, greaterThanOrEqual, lessThan, lessThanOrEqual false (a non-number is also false)
 * - isTrue / isFalse false / false (only a real boolean matches)
 * - containsAny, containsAll false; containsNone TRUE; isEmpty TRUE; isNotEmpty false
 * - and group: every child matches (empty: true). or group: at least one child (empty: false).
 *   negate inverts the group's result.
 */
const compare = (comparison: Comparison, fieldValue: unknown): boolean => {
  const { operator, value } = comparison;
  const missing = isMissing(fieldValue);
  switch (operator) {
    case 'isSet':
      return !missing;
    case 'isNotSet':
      return missing;
    case 'equals':
      return !missing && fieldValue === value;
    case 'notEquals':
      return missing || fieldValue !== value;
    case 'in':
      return !missing && asValueList(value).includes(fieldValue);
    case 'notIn':
      return missing || !asValueList(value).includes(fieldValue);
    case 'contains':
      return typeof fieldValue === 'string' && typeof value === 'string' && fieldValue.includes(value);
    case 'startsWith':
      return typeof fieldValue === 'string' && typeof value === 'string' && fieldValue.startsWith(value);
    case 'greaterThan':
    case 'greaterThanOrEqual':
    case 'lessThan':
    case 'lessThanOrEqual': {
      if (typeof fieldValue !== 'number' || typeof value !== 'number') return false;
      if (operator === 'greaterThan') return fieldValue > value;
      if (operator === 'greaterThanOrEqual') return fieldValue >= value;
      if (operator === 'lessThan') return fieldValue < value;
      return fieldValue <= value;
    }
    case 'isTrue':
      return fieldValue === true;
    case 'isFalse':
      return fieldValue === false;
    case 'containsAny': {
      const list = asList(fieldValue);
      return asValueList(value).some((item) => list.includes(item));
    }
    case 'containsAll': {
      const list = asList(fieldValue);
      const wanted = asValueList(value);
      return wanted.length > 0 && wanted.every((item) => list.includes(item));
    }
    case 'containsNone': {
      const list = asList(fieldValue);
      return !asValueList(value).some((item) => list.includes(item));
    }
    case 'isEmpty':
      return asList(fieldValue).length === 0;
    case 'isNotEmpty':
      return asList(fieldValue).length > 0;
    default:
      return false;
  }
};

const evaluateGroup = (group: ConditionGroup, context: RuleContext, trace: ComparisonTrace[]): boolean => {
  const results = group.conditions.map((child) => {
    if (child.kind === 'group') return evaluateGroup(child, context, trace);
    const matched = compare(child, readPath(context, child.field));
    trace.push({ id: child.id, matched });
    return matched;
  });
  const combined = group.combinator === 'or' ? results.some(Boolean) : results.every(Boolean);
  return group.negate ? !combined : combined;
};

/** Evaluates every comparison (no short-circuit) so the trace is complete. Never throws. */
export const evaluateCondition = (condition: ConditionGroup, context: RuleContext): EvaluationResult => {
  const trace: ComparisonTrace[] = [];
  try {
    const matched = evaluateGroup(condition, context, trace);
    return { matched, trace };
  } catch {
    return { matched: false, trace: [] };
  }
};
