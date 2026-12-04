import type { FC } from 'react';
import { Select } from '@commercetools/nimbus';
import { OPERATORS_BY_TYPE } from './engine';
import type { FieldType, Operator } from './engine';
import type { RuleBuilderLabels } from './labels';

type Props = {
  type: FieldType;
  value: Operator;
  labels: RuleBuilderLabels;
  ariaLabel: string;
  isReadOnly?: boolean;
  isInvalid?: boolean;
  onChange: (operator: Operator) => void;
};

export const OperatorSelect: FC<Props> = ({ type, value, labels, ariaLabel, isReadOnly, isInvalid, onChange }) => (
  <Select.Root
    aria-label={ariaLabel}
    selectedKey={value}
    onSelectionChange={(key: unknown) => key !== null && onChange(String(key) as Operator)}
    isDisabled={isReadOnly}
    isInvalid={isInvalid}
  >
    <Select.Options>
      {OPERATORS_BY_TYPE[type].map((operator) => (
        <Select.Option key={operator} id={operator}>
          {labels.operators[operator]}
        </Select.Option>
      ))}
    </Select.Options>
  </Select.Root>
);
