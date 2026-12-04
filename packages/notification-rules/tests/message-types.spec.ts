import { MESSAGE_TYPES_BY_RESOURCE, SUPPORTED_RESOURCE_TYPES, isSupportedMessageType, resourceTypeOf } from '../src';

// The message types the connector subscribed to before rules existed (notification-sender/src/connector/subscription.ts).
const SUBSCRIPTION_MESSAGES_V2 = [
  'CustomerCreated',
  'CustomerPasswordTokenCreated',
  'OrderCreated',
  'OrderImported',
  'OrderStateChanged',
  'OrderStateTransition',
  'OrderShipmentStateChanged',
  'ReturnInfoAdded',
  'ReturnInfoSet',
];

describe('message catalog', () => {
  it('pins the number of message types per resource', () => {
    expect(MESSAGE_TYPES_BY_RESOURCE.order).toHaveLength(57);
    expect(MESSAGE_TYPES_BY_RESOURCE.customer).toHaveLength(32);
    expect(MESSAGE_TYPES_BY_RESOURCE['customer-password-token']).toHaveLength(1);
    expect(SUPPORTED_RESOURCE_TYPES).toEqual(['order', 'customer', 'customer-password-token']);
  });

  it('supports every message type the connector subscribed to before', () => {
    for (const type of SUBSCRIPTION_MESSAGES_V2) expect(isSupportedMessageType(type)).toBe(true);
  });

  it('keeps each list sorted and free of duplicates', () => {
    for (const resource of SUPPORTED_RESOURCE_TYPES) {
      const list = MESSAGE_TYPES_BY_RESOURCE[resource];
      expect([...list]).toEqual([...new Set(list)].sort());
    }
  });

  it('finds the resource of a message type', () => {
    expect(resourceTypeOf('OrderCreated')).toBe('order');
    expect(resourceTypeOf('CustomerCreated')).toBe('customer');
    expect(resourceTypeOf('CustomerPasswordTokenCreated')).toBe('customer-password-token');
    expect(resourceTypeOf('ProductPublished')).toBeUndefined();
  });
});
