import { NOTIFICATION_BY_MESSAGE_TYPE, NOTIFICATION_KEYS, notificationForMessageType } from '../../src/notifications/registry';
import { DEFAULT_LISTENING } from '../../src/rules-engine/listening/listening';

describe('notification registry', () => {
  it('maps exactly the message types that the default listening settings deliver', () => {
    const subscribed = DEFAULT_LISTENING.messages.flatMap((m) => m.types).sort();
    const mapped = Object.keys(NOTIFICATION_BY_MESSAGE_TYPE).sort();
    expect(mapped).toEqual(subscribed);
  });

  it('covers every notification key with at least one message type', () => {
    const used = new Set(Object.values(NOTIFICATION_BY_MESSAGE_TYPE));
    for (const key of NOTIFICATION_KEYS) expect(used.has(key)).toBe(true);
  });

  it('does not resolve inherited object properties as message types', () => {
    expect(notificationForMessageType('constructor')).toBeUndefined();
    expect(notificationForMessageType('OrderCreated')).toBe('order-confirmation');
  });
});
