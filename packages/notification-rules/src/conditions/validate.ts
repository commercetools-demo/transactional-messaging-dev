// Source: packages/notification-rules. Copied into the apps by tools/sync-shared.mjs.
import { CUSTOM_FIELD_PATH } from '../catalog/fields';
import type { FieldDefinition, FieldType } from '../catalog/fields';
import { LIMITS, OPERATORS_BY_TYPE, VALUE_KIND } from './condition';
import type { Comparison, ConditionGroup } from './condition';

export type ConditionError = {
  id: string;
  code:
    | 'unknown-field'
    | 'operator-not-allowed'
    | 'value-missing'
    | 'value-not-allowed'
    | 'too-deep'
    | 'too-many'
    | 'too-long';
};

const FIELD_TYPES: readonly string[] = ['string', 'number', 'boolean', 'enum', 'stringList'];

const checkComparison = (comparison: Comparison, fields: readonly FieldDefinition[]): ConditionError[] => {
  const { id } = comparison;
  const definition = fields.find((field) => field.path === comparison.field);
  const customType =
    !definition &&
    typeof comparison.field === 'string' &&
    CUSTOM_FIELD_PATH.test(comparison.field) &&
    comparison.fieldType &&
    FIELD_TYPES.includes(comparison.fieldType)
      ? comparison.fieldType
      : undefined;
  const type: FieldType | undefined = definition?.type ?? customType;
  if (!type) return [{ id, code: 'unknown-field' }];
  if (!(OPERATORS_BY_TYPE[type] as readonly string[]).includes(comparison.operator)) {
    return [{ id, code: 'operator-not-allowed' }];
  }
  const kind = VALUE_KIND[comparison.operator];
  const { value } = comparison;
  if (kind === 'none') {
    return value === undefined ? [] : [{ id, code: 'value-not-allowed' }];
  }
  if (value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0)) {
    return [{ id, code: 'value-missing' }];
  }
  if (kind === 'list') {
    if (!Array.isArray(value) || value.some((item) => typeof item !== 'string' || item === '')) {
      return [{ id, code: 'value-not-allowed' }];
    }
    if (value.length > LIMITS.maxListLength || value.some((item) => item.length > LIMITS.maxStringLength)) {
      return [{ id, code: 'too-long' }];
    }
    if (type === 'enum' && definition?.enumValues && value.some((item) => !definition.enumValues!.includes(item))) {
      return [{ id, code: 'value-not-allowed' }];
    }
    return [];
  }
  if (type === 'number') {
    return typeof value === 'number' && Number.isFinite(value) ? [] : [{ id, code: 'value-not-allowed' }];
  }
  if (typeof value !== 'string') return [{ id, code: 'value-not-allowed' }];
  if (value.length > LIMITS.maxStringLength) return [{ id, code: 'too-long' }];
  if (type === 'enum' && definition?.enumValues && !definition.enumValues.includes(value)) {
    return [{ id, code: 'value-not-allowed' }];
  }
  return [];
};

/** Validates a condition tree. Each error carries the id of the comparison or group it belongs to. */
export const validateCondition = (condition: ConditionGroup, fields: readonly FieldDefinition[]): ConditionError[] => {
  const errors: ConditionError[] = [];
  let comparisons = 0;
  const walk = (node: ConditionGroup, depth: number) => {
    if (depth > LIMITS.maxDepth) {
      errors.push({ id: node.id, code: 'too-deep' });
      return;
    }
    for (const child of node.conditions) {
      if (child.kind === 'group') {
        walk(child, depth + 1);
      } else {
        comparisons += 1;
        errors.push(...checkComparison(child, fields));
      }
    }
  };
  walk(condition, 1);
  if (comparisons > LIMITS.maxComparisons) errors.push({ id: condition.id, code: 'too-many' });
  return errors;
};
