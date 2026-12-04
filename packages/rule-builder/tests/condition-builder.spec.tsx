import { useState } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NimbusProvider } from '@commercetools/nimbus';
import { ConditionBuilder } from '../src';
import type { ConditionGroup, FieldDefinition } from '../src/engine';
import { fieldsFor } from '../src/engine';

const FIELDS = fieldsFor({ resourceTypeId: 'order', messageTypes: ['OrderCreated'] });
const empty: ConditionGroup = { kind: 'group', id: 'root', combinator: 'and', conditions: [] };
const counter = () => {
  let n = 0;
  return () => `id-${++n}`;
};

const Harness = ({ initial = empty, onChange, ...rest }: { initial?: ConditionGroup; onChange?: (g: ConditionGroup) => void } & Record<string, unknown>) => {
  const [value, setValue] = useState(initial);
  const ids = useState(counter)[0];
  return (
    <NimbusProvider>
      <ConditionBuilder
        value={value}
        fields={FIELDS as FieldDefinition[]}
        newId={ids}
        onChange={(next) => {
          setValue(next);
          onChange?.(next);
        }}
        {...rest}
      />
    </NimbusProvider>
  );
};

const cmp = (id: string, field = 'recipient.phone', operator = 'isSet', extra = {}) => ({ kind: 'comparison' as const, id, field, operator: operator as never, ...extra });

describe('ConditionBuilder', () => {
  it('shows the empty state and adds a condition for the first field', async () => {
    const onChange = jest.fn();
    render(<Harness onChange={onChange} />);
    expect(screen.getByText('Always (no conditions)')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Add condition' }));
    const next = onChange.mock.calls.at(-1)[0] as ConditionGroup;
    expect(next.conditions).toHaveLength(1);
    expect(next.conditions[0]).toMatchObject({ kind: 'comparison', id: 'id-1', field: FIELDS[0].path });
  });

  it('adds a nested group and removes it again', async () => {
    const onChange = jest.fn();
    render(<Harness onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Add group' }));
    expect((onChange.mock.calls.at(-1)[0] as ConditionGroup).conditions[0]).toMatchObject({ kind: 'group' });
    await userEvent.click(screen.getByRole('button', { name: 'Remove group' }));
    expect((onChange.mock.calls.at(-1)[0] as ConditionGroup).conditions).toHaveLength(0);
  });

  it('hides Add group at the maximum depth', () => {
    const deep: ConditionGroup = {
      kind: 'group', id: 'root', combinator: 'and',
      conditions: [{ kind: 'group', id: 'g2', combinator: 'and', conditions: [{ kind: 'group', id: 'g3', combinator: 'and', conditions: [] }] }],
    };
    render(<Harness initial={deep} />);
    expect(screen.getAllByRole('button', { name: 'Add group' })).toHaveLength(2);
  });

  it('edits a text value', async () => {
    const onChange = jest.fn();
    const initial: ConditionGroup = { ...empty, conditions: [cmp('c1', 'order.shippingCountry', 'equals')] };
    render(<Harness initial={initial} onChange={onChange} />);
    await userEvent.type(screen.getByRole('textbox', { name: /Value for/ }), 'DE');
    expect((onChange.mock.calls.at(-1)[0] as ConditionGroup).conditions[0]).toMatchObject({ value: 'DE' });
  });

  it('shows errors under the row and trace badges', () => {
    const initial: ConditionGroup = { ...empty, conditions: [cmp('c1', 'order.shippingCountry', 'equals')] };
    render(<Harness initial={initial} errors={[{ id: 'c1', code: 'value-missing' }]} trace={[{ id: 'c1', matched: true }]} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a value');
    expect(screen.getByText('Matched')).toBeInTheDocument();
  });

  it('disables every control when read-only', () => {
    const initial: ConditionGroup = { ...empty, conditions: [cmp('c1', 'order.shippingCountry', 'equals', { value: 'DE' })] };
    render(<Harness initial={initial} isReadOnly />);
    expect(screen.queryByRole('button', { name: 'Add condition' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Remove/ })).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /Value for/ })).toBeDisabled();
  });

  it('removes a row', async () => {
    const onChange = jest.fn();
    const initial: ConditionGroup = { ...empty, conditions: [cmp('c1')] };
    render(<Harness initial={initial} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: /^Remove/ }));
    expect((onChange.mock.calls.at(-1)[0] as ConditionGroup).conditions).toHaveLength(0);
  });

  it('switches the combinator to none of', async () => {
    const onChange = jest.fn();
    render(<Harness onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: /Match/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'None of the following' }));
    await waitFor(() => expect(onChange.mock.calls.at(-1)[0]).toMatchObject({ combinator: 'or', negate: true }));
  });
});
