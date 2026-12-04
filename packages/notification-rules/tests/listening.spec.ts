import {
  DEFAULT_LISTENING,
  parseListeningSettings,
  subscriptionMatches,
  toSubscriptionMessages,
} from '../src';
import type { ListeningSettings } from '../src';

// notification-sender/src/connector/subscription.ts in 2.x
const SUBSCRIPTION_MESSAGES_V2 = [
  { resourceTypeId: 'customer', types: ['CustomerCreated'] },
  { resourceTypeId: 'customer-password-token', types: ['CustomerPasswordTokenCreated'] },
  {
    resourceTypeId: 'order',
    types: [
      'OrderCreated',
      'OrderImported',
      'OrderStateChanged',
      'OrderStateTransition',
      'OrderShipmentStateChanged',
      'ReturnInfoAdded',
      'ReturnInfoSet',
    ],
  },
];

describe('listening settings', () => {
  it('defaults to what 2.x subscribed to', () => {
    expect(DEFAULT_LISTENING.messages).toEqual(SUBSCRIPTION_MESSAGES_V2);
    expect(parseListeningSettings(DEFAULT_LISTENING).ok).toBe(true);
  });

  it('reports unknown resources, unknown types, empty lists and a bad shape', () => {
    const errors = (value: unknown) => {
      const result = parseListeningSettings(value);
      return result.ok ? [] : result.errors;
    };
    expect(errors(null)).toHaveLength(1);
    expect(errors({ schemaVersion: 2, messages: [] })).toEqual(['schemaVersion must be 1']);
    expect(errors({ schemaVersion: 1, messages: 'x' })).toContain('messages must be a list');
    expect(errors({ schemaVersion: 1, messages: [{ resourceTypeId: 'product', types: ['ProductPublished'] }] })).toEqual([
      'unsupported resource type: product',
    ]);
    expect(errors({ schemaVersion: 1, messages: [{ resourceTypeId: 'order', types: ['CustomerCreated'] }] })).toHaveLength(1);
    expect(errors({ schemaVersion: 1, messages: [{ resourceTypeId: 'order', types: [] }] })).toEqual([
      'order needs at least one message type',
    ]);
  });

  it('sorts, de-duplicates and drops empty entries', () => {
    const settings: ListeningSettings = {
      schemaVersion: 1,
      messages: [
        { resourceTypeId: 'order', types: ['OrderStateChanged', 'OrderCreated', 'OrderCreated'] },
        { resourceTypeId: 'customer', types: [] },
        { resourceTypeId: 'order', types: ['OrderImported'] },
      ],
    };
    expect(toSubscriptionMessages(settings)).toEqual([
      { resourceTypeId: 'order', types: ['OrderCreated', 'OrderImported', 'OrderStateChanged'] },
    ]);
  });

  it('matches the live subscription regardless of order, and never an empty types list', () => {
    const live = [...SUBSCRIPTION_MESSAGES_V2].reverse().map((m) => ({ ...m, types: [...m.types].reverse() }));
    expect(subscriptionMatches(DEFAULT_LISTENING, live)).toBe(true);
    expect(subscriptionMatches(DEFAULT_LISTENING, [...SUBSCRIPTION_MESSAGES_V2.slice(0, 2)])).toBe(false);
    expect(subscriptionMatches(DEFAULT_LISTENING, [{ resourceTypeId: 'order', types: [] }, ...SUBSCRIPTION_MESSAGES_V2.slice(0, 2)])).toBe(false);
    expect(subscriptionMatches(DEFAULT_LISTENING, [{ resourceTypeId: 'order', types: null }])).toBe(false);
  });
});
