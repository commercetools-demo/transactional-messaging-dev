import { LIMITS } from '../src/engine';
import type { Comparison, ConditionGroup, FieldDefinition } from '../src/engine';
import {
  addComparison,
  addGroup,
  canAddComparison,
  canAddGroup,
  changeField,
  changeOperator,
  countComparisons,
  depthOf,
  newComparison,
  removeNode,
  updateNode,
} from '../src/tree-ops';

const group = (id: string, conditions: ConditionGroup['conditions'] = []): ConditionGroup => ({
  kind: 'group',
  id,
  combinator: 'and',
  conditions,
});
const cmp = (id: string, extra: Partial<Comparison> = {}): Comparison => ({
  kind: 'comparison',
  id,
  field: 'recipient.phone',
  operator: 'isSet',
  ...extra,
});
const STRING_FIELD = { path: 'order.country', type: 'string', label: 'Country', group: 'Order', resourceTypes: ['order'] } as FieldDefinition;
const NUMBER_FIELD = { path: 'order.total', type: 'number', label: 'Total', group: 'Order', resourceTypes: ['order'] } as FieldDefinition;
const ENUM_FIELD = { path: 'order.state', type: 'enum', label: 'State', group: 'Order', resourceTypes: ['order'] } as FieldDefinition;

describe('tree-ops', () => {
  it('adds a comparison to a nested group without mutating the input', () => {
    const root = group('root', [group('inner')]);
    const snapshot = JSON.stringify(root);
    const next = addComparison(root, 'inner', cmp('c1'));
    expect(JSON.stringify(root)).toBe(snapshot);
    expect((next.conditions[0] as ConditionGroup).conditions).toEqual([cmp('c1')]);
  });

  it('adds a group', () => {
    const next = addGroup(group('root'), 'root', group('g1'));
    expect(next.conditions.map((c) => c.id)).toEqual(['g1']);
  });

  it('updates a comparison and a group, keeping kind and id', () => {
    const root = group('root', [cmp('c1'), group('g1')]);
    const a = updateNode(root, 'c1', { operator: 'isNotSet', kind: 'group' } as unknown as Partial<Comparison>);
    expect(a.conditions[0]).toMatchObject({ kind: 'comparison', id: 'c1', operator: 'isNotSet' });
    const b = updateNode(root, 'g1', { combinator: 'or' });
    expect(b.conditions[1]).toMatchObject({ combinator: 'or', id: 'g1' });
    expect(updateNode(root, 'root', { negate: true }).negate).toBe(true);
  });

  it('removes a node but never the root', () => {
    const root = group('root', [cmp('c1'), group('g1', [cmp('c2')])]);
    expect(countComparisons(removeNode(root, 'g1'))).toBe(1);
    expect(removeNode(root, 'root').id).toBe('root');
  });

  it('computes depth and the group limit', () => {
    const root = group('root', [group('g1', [group('g2')])]);
    expect(depthOf(root, 'root')).toBe(1);
    expect(depthOf(root, 'g2')).toBe(3);
    expect(depthOf(root, 'missing')).toBe(-1);
    expect(canAddGroup(root, 'g1')).toBe(true);
    expect(canAddGroup(root, 'g2')).toBe(false);
    expect(LIMITS.maxDepth).toBe(3);
  });

  it('counts comparisons and stops at the limit', () => {
    const many = group('root', Array.from({ length: LIMITS.maxComparisons }, (_, i) => cmp(`c${i}`)));
    expect(countComparisons(many)).toBe(LIMITS.maxComparisons);
    expect(canAddComparison(many)).toBe(false);
    expect(canAddComparison(group('root'))).toBe(true);
  });

  it('creates a comparison with the first operator of the type', () => {
    expect(newComparison(NUMBER_FIELD, 'x')).toEqual({ kind: 'comparison', id: 'x', field: 'order.total', operator: 'equals' });
  });

  describe('changeOperator', () => {
    it('keeps a value of the same kind', () => {
      expect(changeOperator(cmp('c', { operator: 'equals', value: 'DE' }), 'notEquals').value).toBe('DE');
    });
    it('wraps a single value into a list and takes the first item back', () => {
      const list = changeOperator(cmp('c', { operator: 'equals', value: 'DE' }), 'in');
      expect(list.value).toEqual(['DE']);
      expect(changeOperator(cmp('c', { operator: 'in', value: ['DE', 'AT'] }), 'equals').value).toBe('DE');
    });
    it('drops the value for operators without one', () => {
      expect('value' in changeOperator(cmp('c', { operator: 'equals', value: 'DE' }), 'isSet')).toBe(false);
    });
    it('leaves no value when there is nothing to convert', () => {
      expect(changeOperator(cmp('c', { operator: 'in', value: [] }), 'equals').value).toBeUndefined();
    });
  });

  describe('changeField', () => {
    it('keeps operator and value for a field of the same type', () => {
      const next = changeField(cmp('c', { field: 'order.a', operator: 'startsWith', value: 'x' }), STRING_FIELD, 'string');
      expect(next).toMatchObject({ field: 'order.country', operator: 'startsWith', value: 'x' });
    });
    it('starts over when the type differs', () => {
      const next = changeField(cmp('c', { operator: 'startsWith', value: 'x' }), NUMBER_FIELD, 'string');
      expect(next).toEqual({ kind: 'comparison', id: 'c', field: 'order.total', operator: 'equals' });
    });
    it('always starts over between enums, whose values differ', () => {
      const next = changeField(cmp('c', { operator: 'equals', value: 'Open' }), ENUM_FIELD, 'enum');
      expect(next.value).toBeUndefined();
    });
  });
});
