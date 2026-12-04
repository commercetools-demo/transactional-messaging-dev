import type { FC } from 'react';
import { Box } from '@commercetools/nimbus';
import type { ConditionGroup, FieldDefinition } from './engine';
import { describeCondition } from './describe';
import type { RuleBuilderLabels } from './labels';

export const ConditionSummary: FC<{ value: ConditionGroup; fields: readonly FieldDefinition[]; labels?: Partial<RuleBuilderLabels> }> = ({
  value, fields, labels,
}) => <Box>{describeCondition(value, fields, labels)}</Box>;
