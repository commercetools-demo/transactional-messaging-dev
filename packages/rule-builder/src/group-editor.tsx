import type { FC } from 'react';
import { Box, Button, IconButton, Select, Stack, Tooltip } from '@commercetools/nimbus';
import { Delete } from '@commercetools/nimbus-icons';
import type { ComparisonTrace, ConditionError, ConditionGroup, FieldDefinition } from './engine';
import type { RuleBuilderLabels } from './labels';
import { ComparisonRow } from './comparison-row';
import type { EnumOptions } from './value-input';
import { canAddComparison, canAddGroup, newComparison, newGroup, updateNode, addComparison, addGroup, removeNode } from './tree-ops';

export type GroupContext = {
  root: ConditionGroup;
  fields: readonly FieldDefinition[];
  enumOptions?: Record<string, EnumOptions>;
  errors: readonly ConditionError[];
  trace?: readonly ComparisonTrace[];
  labels: RuleBuilderLabels;
  isReadOnly?: boolean;
  customPrefix: 'order.custom.' | 'customer.custom.';
  newId: () => string;
  onChange: (next: ConditionGroup) => void;
};

type Mode = 'all' | 'any' | 'none';
const modeOf = (g: ConditionGroup): Mode => (g.negate ? 'none' : g.combinator === 'and' ? 'all' : 'any');

export const GroupEditor: FC<{ group: ConditionGroup; ctx: GroupContext; isRoot?: boolean }> = ({ group, ctx, isRoot }) => {
  const { root, fields, labels, isReadOnly, newId, onChange } = ctx;
  const mode = modeOf(group);
  const label = labels[mode];
  const canAdd = canAddComparison(root);
  const set = (next: ConditionGroup) => onChange(next);

  return (
    <Box role="group" aria-label={label} borderWidth="1px" borderStyle="solid" borderColor="neutral.6" borderRadius="200" padding="300">
      <Stack direction="column" gap="300">
        <Stack direction="row" gap="200" alignItems="center">
          <Select.Root
            aria-label={labels.combinator}
            selectedKey={mode}
            isDisabled={isReadOnly}
            onSelectionChange={(key: unknown) => {
              const m = String(key) as Mode;
              set(updateNode(root, group.id, m === 'all' ? { combinator: 'and', negate: false } : m === 'any' ? { combinator: 'or', negate: false } : { combinator: 'or', negate: true }));
            }}
          >
            <Select.Options>
              {(['all', 'any', 'none'] as const).map((m) => (
                <Select.Option key={m} id={m}>
                  {labels[m]}
                </Select.Option>
              ))}
            </Select.Options>
          </Select.Root>
          {!isRoot && !isReadOnly && (
            <IconButton aria-label={labels.removeGroup} size="xs" variant="ghost" onPress={() => set(removeNode(root, group.id))}>
              <Delete />
            </IconButton>
          )}
        </Stack>
        {group.conditions.length === 0 && <Box fontSize="sm">{labels.emptyGroup}</Box>}
        {group.conditions.map((node) =>
          node.kind === 'group' ? (
            <GroupEditor key={node.id} group={node} ctx={ctx} />
          ) : (
            <ComparisonRow
              key={node.id}
              comparison={node}
              fields={fields}
              enumOptions={ctx.enumOptions}
              errors={ctx.errors.filter((e) => e.id === node.id)}
              trace={ctx.trace?.find((t) => t.id === node.id)}
              labels={labels}
              isReadOnly={isReadOnly}
              customPrefix={ctx.customPrefix}
              onChange={(next) => set(updateNode(root, node.id, next))}
              onRemove={() => set(removeNode(root, node.id))}
            />
          )
        )}
        {ctx.errors.filter((e) => e.id === group.id).map((e) => (
          <Box key={e.code} role="alert" color="critical.11" fontSize="sm">
            {labels.errors[e.code]}
          </Box>
        ))}
        {!isReadOnly && (
          <Stack direction="row" gap="200">
            <Tooltip.Root>
              <Button
                size="xs"
                variant="outline"
                isDisabled={!canAdd || fields.length === 0}
                onPress={() => set(addComparison(root, group.id, newComparison(fields[0], newId())))}
              >
                {labels.addCondition}
              </Button>
              {!canAdd && <Tooltip.Content>{labels.addConditionDisabled}</Tooltip.Content>}
            </Tooltip.Root>
            {canAddGroup(root, group.id) && (
              <Button size="xs" variant="outline" onPress={() => set(addGroup(root, group.id, newGroup(newId())))}>
                {labels.addGroup}
              </Button>
            )}
          </Stack>
        )}
      </Stack>
    </Box>
  );
};
