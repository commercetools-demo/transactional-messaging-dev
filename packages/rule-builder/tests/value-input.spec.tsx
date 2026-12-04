import { useState } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NimbusProvider } from '@commercetools/nimbus';
import type { Comparison, FieldDefinition } from '../src/engine';
import { DEFAULT_LABELS } from '../src/labels';
import { ValueInput } from '../src/value-input';

const field = (extra: Partial<FieldDefinition>): FieldDefinition =>
  ({ path: 'x', type: 'string', label: 'X', group: 'Order', resourceTypes: ['order'], ...extra }) as FieldDefinition;

const Harness = ({ comparison, def, type, options, onChange }: { comparison: Comparison; def: FieldDefinition; type: FieldDefinition['type']; options?: { value: string; label: string }[]; onChange: (v: Comparison['value']) => void }) => {
  const [c, setC] = useState(comparison);
  return (
    <NimbusProvider>
      <ValueInput
        comparison={c}
        field={def}
        type={type}
        options={options}
        labels={DEFAULT_LABELS}
        ariaLabel="value"
        onChange={(v) => {
          setC({ ...c, value: v });
          onChange(v);
        }}
      />
    </NimbusProvider>
  );
};
const base = (operator: Comparison['operator'], value?: Comparison['value']): Comparison => ({ kind: 'comparison', id: 'c', field: 'x', operator, ...(value === undefined ? {} : { value }) });

describe('ValueInput', () => {
  it('renders nothing for operators without a value', () => {
    render(<Harness comparison={base('isSet')} def={field({})} type="string" onChange={jest.fn()} />);
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });

  it('stores cents for a decimal amount', async () => {
    const onChange = jest.fn();
    render(<Harness comparison={base('greaterThan')} def={field({ type: 'number', unit: 'cents' })} type="number" onChange={onChange} />);
    await userEvent.type(screen.getByRole('textbox', { name: 'value' }), '100.5');
    expect(onChange).toHaveBeenLastCalledWith(10050);
    expect(screen.getByText(/two decimals/)).toBeInTheDocument();
  });

  it('stores plain numbers as they are', async () => {
    const onChange = jest.fn();
    render(<Harness comparison={base('greaterThan')} def={field({ type: 'number' })} type="number" onChange={onChange} />);
    await userEvent.type(screen.getByRole('textbox', { name: 'value' }), '12');
    expect(onChange).toHaveBeenLastCalledWith(12);
  });

  it('falls back to a text input for an enum source without options', async () => {
    const onChange = jest.fn();
    render(<Harness comparison={base('equals')} def={field({ type: 'enum', enumSource: 'orderStates' })} type="enum" onChange={onChange} />);
    await userEvent.type(screen.getByRole('textbox', { name: 'value' }), 'a');
    expect(onChange).toHaveBeenLastCalledWith('a');
  });

  it('shows a select for an enum with options', async () => {
    const onChange = jest.fn();
    render(<Harness comparison={base('equals', 'Open')} def={field({ type: 'enum' })} type="enum" options={[{ value: 'Open', label: 'Open' }, { value: 'Complete', label: 'Complete' }]} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: /value/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Complete' }));
    expect(onChange).toHaveBeenLastCalledWith('Complete');
  });

  it('creates list values by typing and pressing Enter', async () => {
    const onChange = jest.fn();
    render(<Harness comparison={base('in')} def={field({})} type="string" onChange={onChange} />);
    await userEvent.type(screen.getByRole('combobox', { name: 'value' }), 'DE{Enter}');
    expect(onChange).toHaveBeenLastCalledWith(['DE']);
  });

  it('picks list values only from the options of an enum', async () => {
    const onChange = jest.fn();
    render(<Harness comparison={base('in')} def={field({ type: 'enum' })} type="enum" options={[{ value: 'Open', label: 'Open' }]} onChange={onChange} />);
    await userEvent.type(screen.getByRole('combobox', { name: 'value' }), 'Op');
    await waitFor(() => expect(document.querySelector('[role="option"]')).toBeInTheDocument());
    await userEvent.click(document.querySelector('[role="option"]') as Element);
    expect(onChange).toHaveBeenLastCalledWith(['Open']);
  });
});
