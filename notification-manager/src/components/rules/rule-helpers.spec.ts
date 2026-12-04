import type { NotificationMapping } from '../../shared/mappings/notification-mapping';
import type { StoredTemplate } from '../../hooks/use-templates';
import type {
  NotificationRule,
  ListeningSettings,
} from '../../shared/rules-engine';
import { emptyCondition } from '../../shared/rules-engine';
import {
  duplicateRule,
  emptyRule,
  movePriority,
  nextPriority,
  ruleStatuses,
  rulesFromMappings,
  sortRules,
  withTriggerTypes,
} from './rule-helpers';

const ids = () => {
  let n = 0;
  return () => `id-${++n}`;
};
const rule = (extra: Partial<NotificationRule> = {}): NotificationRule => ({
  schemaVersion: 1,
  name: 'R',
  enabled: true,
  priority: 10,
  trigger: { resourceTypeId: 'order', messageTypes: ['OrderCreated'] },
  condition: emptyCondition('root'),
  actions: [{ channel: 'email', templateKey: 'tpl-1' }],
  ...extra,
});
const listening: ListeningSettings = {
  schemaVersion: 1,
  messages: [{ resourceTypeId: 'order', types: ['OrderCreated'] }],
};
const template = (key: string, notification: string): StoredTemplate =>
  ({
    key,
    updatedAt: '',
    template: {
      schemaVersion: 1,
      channel: 'email',
      name: key,
      notification,
      subject: 's',
      mjml: '',
      html: '',
    },
  } as unknown as StoredTemplate);

describe('ruleStatuses', () => {
  it('is ok when listening and the template exists and fits', () => {
    expect(
      ruleStatuses({
        rule: rule(),
        listening,
        templates: [template('tpl-1', 'order-confirmation')],
      })
    ).toEqual(['ok']);
  });
  it('reports a message type that is not listened to', () => {
    const r = rule({
      trigger: {
        resourceTypeId: 'order',
        messageTypes: ['OrderCreated', 'OrderImported'],
      },
    });
    expect(
      ruleStatuses({
        rule: r,
        listening,
        templates: [template('tpl-1', 'order-event')],
      })
    ).toEqual(['not-listening']);
  });
  it('reports a missing template and a template for another notification', () => {
    expect(ruleStatuses({ rule: rule(), listening, templates: [] })).toEqual([
      'template-missing',
    ]);
    expect(
      ruleStatuses({
        rule: rule(),
        listening,
        templates: [template('tpl-1', 'order-refund')],
      })
    ).toEqual(['template-does-not-fit']);
  });
  it('accepts a generic template for any message type of the resource', () => {
    expect(
      ruleStatuses({
        rule: rule(),
        listening,
        templates: [template('tpl-1', 'order-event')],
      })
    ).toEqual(['ok']);
  });
});

describe('ordering', () => {
  const stored = (key: string, priority: number) => ({
    key,
    rule: rule({ priority }),
  });
  it('sorts by priority, then key', () => {
    expect(
      sortRules([stored('b', 5), stored('a', 5), stored('c', 1)]).map(
        (r) => r.key
      )
    ).toEqual(['c', 'a', 'b']);
  });
  it('proposes the highest priority plus ten', () => {
    expect(nextPriority([])).toBe(100);
    expect(nextPriority([stored('a', 30), stored('b', 5)])).toBe(40);
  });
  it('swaps priorities with the neighbour', () => {
    const sorted = sortRules([stored('a', 10), stored('b', 20)]);
    const changed = movePriority(sorted, 'b', -1);
    expect(changed.map((r) => [r.key, r.rule.priority])).toEqual([
      ['b', 10],
      ['a', 20],
    ]);
    expect(movePriority(sorted, 'a', -1)).toEqual([]);
  });
  it('separates equal priorities by one step', () => {
    const sorted = sortRules([stored('a', 10), stored('b', 10)]);
    expect(
      movePriority(sorted, 'b', -1).map((r) => [r.key, r.rule.priority])
    ).toEqual([['b', 9]]);
  });
});

describe('copies and defaults', () => {
  it('duplicates disabled with a suffix', () => {
    expect(duplicateRule(rule({ name: 'VIP' }))).toMatchObject({
      name: 'VIP (copy)',
      enabled: false,
    });
  });
  it('starts a new rule disabled, for order created, with no actions', () => {
    expect(emptyRule(ids())).toMatchObject({
      enabled: false,
      actions: [],
      trigger: { messageTypes: ['OrderCreated'] },
    });
  });
});

describe('rulesFromMappings', () => {
  const mapping = (
    notification: NotificationMapping['notification'],
    channel: 'email' | 'sms',
    enabled: boolean,
    templateKey: string
  ): NotificationMapping =>
    ({
      schemaVersion: 3,
      notification,
      channel,
      enabled,
      templateKey,
    } as NotificationMapping);
  const name = (n: string) => `${n} (from mappings)`;

  it('creates one rule per notification with both channels when both are enabled', () => {
    const [r] = rulesFromMappings(
      [
        mapping('order-confirmation', 'email', true, 'e'),
        mapping('order-confirmation', 'sms', true, 's'),
      ],
      ids(),
      name
    );
    expect(r).toMatchObject({
      name: 'order-confirmation (from mappings)',
      enabled: true,
      priority: 1000,
      trigger: {
        resourceTypeId: 'order',
        messageTypes: expect.arrayContaining(['OrderCreated']),
      },
      actions: [
        { channel: 'email', templateKey: 'e' },
        { channel: 'sms', templateKey: 's' },
      ],
    });
    expect(r.condition.conditions).toEqual([]);
  });
  it('keeps only the enabled mapping when the other is disabled', () => {
    const [r] = rulesFromMappings(
      [
        mapping('order-confirmation', 'email', true, 'e'),
        mapping('order-confirmation', 'sms', false, 's'),
      ],
      ids(),
      name
    );
    expect(r.enabled).toBe(true);
    expect(r.actions).toEqual([{ channel: 'email', templateKey: 'e' }]);
  });
  it('makes a disabled rule with both actions when both are disabled', () => {
    const [r] = rulesFromMappings(
      [
        mapping('order-confirmation', 'email', false, 'e'),
        mapping('order-confirmation', 'sms', false, 's'),
      ],
      ids(),
      name
    );
    expect(r.enabled).toBe(false);
    expect(r.actions).toHaveLength(2);
  });
  it('numbers priorities 1000, 1010, … and skips notifications without mappings', () => {
    const rules = rulesFromMappings(
      [
        mapping('order-refund', 'email', true, 'a'),
        mapping('customer-registration', 'email', true, 'b'),
      ],
      ids(),
      name
    );
    expect(rules.map((r) => r.priority)).toEqual([1000, 1010]);
    expect(rules.map((r) => r.trigger.resourceTypeId)).toEqual([
      'order',
      'customer',
    ]);
  });
  it('returns nothing for no mappings', () => {
    expect(rulesFromMappings([], ids(), name)).toEqual([]);
  });
});

describe('withTriggerTypes', () => {
  it('adds the trigger types to the resource and keeps the others', () => {
    const next = withTriggerTypes(
      {
        schemaVersion: 1,
        messages: [
          { resourceTypeId: 'customer', types: ['CustomerCreated'] },
          { resourceTypeId: 'order', types: ['OrderCreated'] },
        ],
      },
      {
        resourceTypeId: 'order',
        messageTypes: ['OrderImported', 'OrderCreated'],
      }
    );
    expect(next.messages).toEqual([
      { resourceTypeId: 'customer', types: ['CustomerCreated'] },
      { resourceTypeId: 'order', types: ['OrderCreated', 'OrderImported'] },
    ]);
  });
});
