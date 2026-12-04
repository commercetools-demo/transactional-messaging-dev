import { useEffect, useState, type FC } from 'react';
import { Box, ComboBox, Select, TextInput } from '@commercetools/nimbus';
import { VALUE_KIND } from './engine';
import type { Comparison, FieldDefinition, FieldType } from './engine';
import { formatCents, parseCents } from './cents';
import type { RuleBuilderLabels } from './labels';

export type EnumOptions = ReadonlyArray<{ value: string; label: string }>;

type Props = {
  comparison: Comparison;
  field?: FieldDefinition;
  type: FieldType;
  options?: EnumOptions;
  labels: RuleBuilderLabels;
  ariaLabel: string;
  isReadOnly?: boolean;
  isInvalid?: boolean;
  onChange: (value: Comparison['value']) => void;
};

/** What the value of an enum field can be picked from, or undefined when the author types it. */
export const optionsFor = (field: FieldDefinition | undefined, enumOptions?: Record<string, EnumOptions>): EnumOptions | undefined => {
  if (field?.enumValues) return field.enumValues.map((value) => ({ value, label: value }));
  if (field?.enumSource) return enumOptions?.[field.enumSource];
  return undefined;
};

const ListInput: FC<Props & { options?: EnumOptions }> = ({ comparison, options, labels, ariaLabel, isReadOnly, isInvalid, onChange }) => {
  const selected = Array.isArray(comparison.value) ? comparison.value : [];
  const [created, setCreated] = useState<string[]>([]);
  const known = new Set((options ?? []).map((o) => o.value));
  const items = [
    ...(options ?? []).map((o) => ({ id: o.value, name: o.label })),
    ...[...selected, ...created].filter((v, i, all) => !known.has(v) && all.indexOf(v) === i).map((v) => ({ id: v, name: v })),
  ];
  return (
    <ComboBox.Root
      aria-label={ariaLabel}
      items={items}
      selectionMode="multiple"
      selectedKeys={selected}
      onSelectionChange={(keys: unknown) => onChange(Array.from(keys as Iterable<string>).map(String))}
      allowsCustomOptions={!options}
      getNewOptionData={(input: string) => ({ id: input, name: input })}
      onCreateOption={(item: { id: string }) => setCreated((prev) => [...prev, item.id])}
      placeholder={options ? undefined : labels.valueListPlaceholder}
      isReadOnly={isReadOnly}
      isDisabled={isReadOnly}
      isInvalid={isInvalid}
    >
      <ComboBox.Trigger />
      <ComboBox.Popover>
        <ComboBox.ListBox>{(item: { id: string; name: string }) => <ComboBox.Option id={item.id}>{item.name}</ComboBox.Option>}</ComboBox.ListBox>
      </ComboBox.Popover>
    </ComboBox.Root>
  );
};

/** Text for a decimal value. Keeps what the author types while it is incomplete, such as "10.". */
const NumberInput: FC<Props> = ({ comparison, field, labels, ariaLabel, isReadOnly, isInvalid, onChange }) => {
  const cents = field?.unit === 'cents';
  const stored = typeof comparison.value === 'number' ? comparison.value : undefined;
  const show = (n: number | undefined) => (n === undefined ? '' : cents ? formatCents(n) : String(n));
  const [text, setText] = useState(show(stored));
  useEffect(() => {
    // Follow outside changes (a reset), not our own typing.
    const parsed = cents ? parseCents(text) : text.trim() === '' || Number.isNaN(Number(text)) ? undefined : Number(text);
    if (parsed !== stored) setText(show(stored));
  }, [stored]);
  return (
    <>
      <TextInput
        aria-label={ariaLabel}
        value={text}
        inputMode="decimal"
        isReadOnly={isReadOnly}
        isDisabled={isReadOnly}
        isInvalid={isInvalid}
        onChange={(next: string) => {
          setText(next);
          if (next.trim() === '') return onChange(undefined);
          const parsed = cents ? parseCents(next) : Number.isNaN(Number(next)) ? undefined : Number(next);
          if (parsed !== undefined) onChange(parsed);
        }}
      />
      {cents && <Box fontSize="sm">{labels.centsHelp}</Box>}
    </>
  );
};

export const ValueInput: FC<Props> = (props) => {
  const { comparison, type, options, ariaLabel, isReadOnly, isInvalid, onChange } = props;
  const kind = VALUE_KIND[comparison.operator];
  if (kind === 'none') return null;
  if (kind === 'list') return <ListInput {...props} options={type === 'string' || type === 'stringList' ? undefined : options} />;
  if (type === 'number') return <NumberInput {...props} />;
  if (type === 'enum' && options) {
    return (
      <Select.Root
        aria-label={ariaLabel}
        selectedKey={typeof comparison.value === 'string' ? comparison.value : null}
        onSelectionChange={(key: unknown) => onChange(key === null ? undefined : String(key))}
        isDisabled={isReadOnly}
        isInvalid={isInvalid}
      >
        <Select.Options items={options.map((o) => ({ id: o.value, name: o.label }))}>
          {(item: { id: string; name: string }) => <Select.Option id={item.id}>{item.name}</Select.Option>}
        </Select.Options>
      </Select.Root>
    );
  }
  return (
    <TextInput
      aria-label={ariaLabel}
      value={typeof comparison.value === 'string' ? comparison.value : ''}
      isReadOnly={isReadOnly}
      isDisabled={isReadOnly}
      isInvalid={isInvalid}
      onChange={(next: string) => onChange(next === '' ? undefined : next)}
    />
  );
};
