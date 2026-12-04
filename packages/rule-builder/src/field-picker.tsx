import type { FC } from 'react';
import { Select } from '@commercetools/nimbus';
import type { FieldDefinition } from './engine';
import type { RuleBuilderLabels } from './labels';

export const CUSTOM_KEY = '__custom__';
const GROUP_ORDER: FieldDefinition['group'][] = ['Message', 'Recipient', 'Change', 'Order', 'Customer', 'Custom fields'];

type Props = {
  fields: readonly FieldDefinition[];
  /** The selected field path, or CUSTOM_KEY for a custom field. */
  value: string;
  labels: RuleBuilderLabels;
  ariaLabel: string;
  isReadOnly?: boolean;
  isInvalid?: boolean;
  onChange: (key: string) => void;
};

export const FieldPicker: FC<Props> = ({ fields, value, labels, ariaLabel, isReadOnly, isInvalid, onChange }) => (
  <Select.Root
    aria-label={ariaLabel}
    selectedKey={value}
    onSelectionChange={(key: unknown) => key !== null && onChange(String(key))}
    isDisabled={isReadOnly}
    isInvalid={isInvalid}
  >
    <Select.Options>
      {GROUP_ORDER.filter((group) => fields.some((f) => f.group === group)).map((group) => (
        <Select.OptionGroup key={group} label={labels.fieldGroups[group]}>
          {fields
            .filter((f) => f.group === group)
            .map((f) => (
              <Select.Option key={f.path} id={f.path}>
                {f.label}
              </Select.Option>
            ))}
        </Select.OptionGroup>
      ))}
      <Select.OptionGroup label={labels.customField}>
        <Select.Option id={CUSTOM_KEY}>{labels.customField}</Select.Option>
      </Select.OptionGroup>
    </Select.Options>
  </Select.Root>
);
