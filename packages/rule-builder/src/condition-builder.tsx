import type { FC } from 'react';
import type { ComparisonTrace, ConditionError, ConditionGroup, FieldDefinition } from './engine';
import { DEFAULT_LABELS, mergeLabels, type RuleBuilderLabels } from './labels';
import { GroupEditor } from './group-editor';
import type { EnumOptions } from './value-input';

export type ConditionBuilderProps = {
  value: ConditionGroup;
  onChange: (next: ConditionGroup) => void;
  /** Usually fieldsFor(trigger) from the engine. */
  fields: readonly FieldDefinition[];
  /** Options for fields with an enumSource, for example the Project's order States. */
  enumOptions?: Record<string, EnumOptions>;
  /** From validateCondition; shown with the row or group that has the id. */
  errors?: readonly ConditionError[];
  /** From evaluateCondition; shows a matched or not matched badge per row. */
  trace?: readonly ComparisonTrace[];
  isReadOnly?: boolean;
  labels?: Partial<RuleBuilderLabels>;
  /** Id generator; defaults to crypto.randomUUID. Tests pass a counter. */
  newId?: () => string;
};

/** Controlled: it keeps no copy of the tree. */
export const ConditionBuilder: FC<ConditionBuilderProps> = ({
  value, onChange, fields, enumOptions, errors = [], trace, isReadOnly, labels, newId = () => crypto.randomUUID(),
}) => (
  <GroupEditor
    group={value}
    isRoot
    ctx={{
      root: value,
      fields,
      enumOptions,
      errors,
      trace,
      labels: labels ? mergeLabels(labels) : DEFAULT_LABELS,
      isReadOnly,
      customPrefix: fields.some((f) => f.resourceTypes.includes('order')) ? 'order.custom.' : 'customer.custom.',
      newId,
      onChange,
    }}
  />
);
