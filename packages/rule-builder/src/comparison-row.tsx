import type { FC } from 'react';
import { Badge, Box, IconButton, Select, Stack, TextInput } from '@commercetools/nimbus';
import { Delete } from '@commercetools/nimbus-icons';
import { CUSTOM_FIELD_PATH } from './engine';
import type { Comparison, ComparisonTrace, ConditionError, FieldDefinition, FieldType, Operator } from './engine';
import type { RuleBuilderLabels } from './labels';
import { CUSTOM_KEY, FieldPicker } from './field-picker';
import { OperatorSelect } from './operator-select';
import { ValueInput, optionsFor, type EnumOptions } from './value-input';
import { changeField, changeOperator } from './tree-ops';

export type RowProps = {
  comparison: Comparison;
  fields: readonly FieldDefinition[];
  enumOptions?: Record<string, EnumOptions>;
  errors: readonly ConditionError[];
  trace?: ComparisonTrace;
  labels: RuleBuilderLabels;
  isReadOnly?: boolean;
  customPrefix: 'order.custom.' | 'customer.custom.';
  onChange: (next: Comparison) => void;
  onRemove: () => void;
};

const CUSTOM_TYPES: ReadonlyArray<'string' | 'number' | 'boolean'> = ['string', 'number', 'boolean'];

export const ComparisonRow: FC<RowProps> = ({
  comparison, fields, enumOptions, errors, trace, labels, isReadOnly, customPrefix, onChange, onRemove,
}) => {
  const definition = fields.find((f) => f.path === comparison.field);
  const isCustom = !definition;
  const type: FieldType = definition?.type ?? comparison.fieldType ?? 'string';
  const name = definition?.label ?? comparison.field;
  const invalid = errors.length > 0;

  const pickField = (key: string) => {
    if (key === CUSTOM_KEY) {
      const { value: _v, ...rest } = comparison;
      onChange({ ...rest, field: customPrefix, fieldType: 'string', operator: 'equals' });
      return;
    }
    const next = fields.find((f) => f.path === key);
    if (next) onChange(changeField(comparison, next, isCustom ? undefined : type));
  };

  return (
    <Stack direction="row" gap="200" alignItems="flex-start" role="group" aria-label={name} data-testid={`row-${comparison.id}`}>
      <FieldPicker
        fields={fields}
        value={isCustom ? CUSTOM_KEY : comparison.field}
        labels={labels}
        ariaLabel={`${labels.fieldFor} ${name}`}
        isReadOnly={isReadOnly}
        isInvalid={invalid}
        onChange={pickField}
      />
      {isCustom && (
        <>
          <TextInput
            aria-label={labels.customFieldName}
            value={comparison.field}
            isReadOnly={isReadOnly}
            isInvalid={invalid || !CUSTOM_FIELD_PATH.test(comparison.field)}
            onChange={(next: string) => onChange({ ...comparison, field: next })}
          />
          <Select.Root
            aria-label={labels.customFieldType}
            selectedKey={type}
            isDisabled={isReadOnly}
            onSelectionChange={(key: unknown) => {
              const nextType = String(key) as 'string' | 'number' | 'boolean';
              const { value: _v, ...rest } = comparison;
              onChange({ ...rest, fieldType: nextType, operator: nextType === 'boolean' ? 'isTrue' : 'equals' });
            }}
          >
            <Select.Options>
              {CUSTOM_TYPES.map((t) => (
                <Select.Option key={t} id={t}>
                  {labels.customFieldTypes[t]}
                </Select.Option>
              ))}
            </Select.Options>
          </Select.Root>
        </>
      )}
      <OperatorSelect
        type={type}
        value={comparison.operator}
        labels={labels}
        ariaLabel={`${labels.operatorFor} ${name}`}
        isReadOnly={isReadOnly}
        isInvalid={invalid}
        onChange={(operator: Operator) => onChange(changeOperator(comparison, operator))}
      />
      <ValueInput
        comparison={comparison}
        field={definition}
        type={type}
        options={optionsFor(definition, enumOptions)}
        labels={labels}
        ariaLabel={`${labels.valueFor} ${name}`}
        isReadOnly={isReadOnly}
        isInvalid={invalid}
        onChange={(value) => {
          const { value: _old, ...rest } = comparison;
          onChange(value === undefined ? rest : { ...rest, value });
        }}
      />
      {trace && <Badge colorPalette={trace.matched ? 'positive' : 'neutral'}>{trace.matched ? labels.matched : labels.notMatched}</Badge>}
      {!isReadOnly && (
        <IconButton aria-label={`${labels.remove} ${name}`} size="xs" variant="ghost" onPress={onRemove}>
          <Delete />
        </IconButton>
      )}
      {invalid && (
        <Box role="alert" color="critical.11" fontSize="sm">
          {errors.map((e) => labels.errors[e.code]).join('. ')}
        </Box>
      )}
    </Stack>
  );
};
