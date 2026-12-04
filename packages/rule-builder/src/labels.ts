import type { ConditionError, FieldDefinition, Operator } from './engine';

/** Every visible string. The Merchant Center passes translations, so the package needs no i18n library. */
export type RuleBuilderLabels = {
  all: string;
  any: string;
  none: string;
  addCondition: string;
  addGroup: string;
  addConditionDisabled: string;
  remove: string;
  removeGroup: string;
  field: string;
  operator: string;
  value: string;
  fieldFor: string;
  operatorFor: string;
  valueFor: string;
  combinator: string;
  emptyGroup: string;
  matched: string;
  notMatched: string;
  centsHelp: string;
  valueListPlaceholder: string;
  customField: string;
  customFieldName: string;
  customFieldType: string;
  customFieldTypes: Record<'string' | 'number' | 'boolean', string>;
  operators: Record<Operator, string>;
  errors: Record<ConditionError['code'], string>;
  fieldGroups: Record<FieldDefinition['group'], string>;
  and: string;
  or: string;
  not: string;
};

export const DEFAULT_LABELS: RuleBuilderLabels = {
  all: 'All of the following',
  any: 'Any of the following',
  none: 'None of the following',
  addCondition: 'Add condition',
  addGroup: 'Add group',
  addConditionDisabled: 'The maximum number of conditions is reached',
  remove: 'Remove',
  removeGroup: 'Remove group',
  field: 'Field',
  operator: 'Operator',
  value: 'Value',
  fieldFor: 'Field',
  operatorFor: 'Operator for',
  valueFor: 'Value for',
  combinator: 'Match',
  emptyGroup: 'Always (no conditions)',
  matched: 'Matched',
  notMatched: 'Not matched',
  centsHelp: 'Enter an amount with two decimals. Currencies with another number of decimals are not supported yet.',
  valueListPlaceholder: 'Type a value and press Enter',
  customField: 'Custom field',
  customFieldName: 'Custom field path, for example order.custom.giftWrap',
  customFieldType: 'Custom field type',
  customFieldTypes: { string: 'Text', number: 'Number', boolean: 'Yes / no' },
  operators: {
    equals: 'is',
    notEquals: 'is not',
    in: 'is one of',
    notIn: 'is not one of',
    contains: 'contains',
    startsWith: 'starts with',
    greaterThan: 'is greater than',
    greaterThanOrEqual: 'is at least',
    lessThan: 'is less than',
    lessThanOrEqual: 'is at most',
    isSet: 'is set',
    isNotSet: 'is not set',
    isTrue: 'is true',
    isFalse: 'is false',
    containsAny: 'contains any of',
    containsAll: 'contains all of',
    containsNone: 'contains none of',
    isEmpty: 'is empty',
    isNotEmpty: 'is not empty',
  },
  errors: {
    'unknown-field': 'This field is not available for the selected trigger',
    'operator-not-allowed': 'This operator does not fit the field',
    'value-missing': 'Enter a value',
    'value-not-allowed': 'This value is not allowed',
    'too-deep': 'Groups are nested too deeply',
    'too-many': 'There are too many conditions',
    'too-long': 'This value is too long',
  },
  fieldGroups: {
    Message: 'Message',
    Recipient: 'Recipient',
    Change: 'Change',
    Order: 'Order',
    Customer: 'Customer',
    'Custom fields': 'Custom fields',
  },
  and: 'and',
  or: 'or',
  not: 'not',
};

/** Nested label tables are merged, so a translation may override a few operators and keep the rest. */
export const mergeLabels = (override: Partial<RuleBuilderLabels> = {}): RuleBuilderLabels => ({
  ...DEFAULT_LABELS,
  ...override,
  operators: { ...DEFAULT_LABELS.operators, ...override.operators },
  errors: { ...DEFAULT_LABELS.errors, ...override.errors },
  fieldGroups: { ...DEFAULT_LABELS.fieldGroups, ...override.fieldGroups },
  customFieldTypes: { ...DEFAULT_LABELS.customFieldTypes, ...override.customFieldTypes },
});
