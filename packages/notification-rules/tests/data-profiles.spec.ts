import {
  DATA_PROFILES,
  PROFILE_BY_MESSAGE_TYPE,
  isSupportedMessageType,
  profileForMessageType,
  templateFitsTrigger,
} from '../src';

describe('data profiles', () => {
  it('only maps supported message types to known profiles', () => {
    for (const [type, profile] of Object.entries(PROFILE_BY_MESSAGE_TYPE)) {
      expect(isSupportedMessageType(type)).toBe(true);
      expect(DATA_PROFILES).toContain(profile);
    }
  });

  it('falls back to the generic profile of the resource', () => {
    expect(profileForMessageType('OrderCreated')).toBe('order-confirmation');
    expect(profileForMessageType('OrderPaymentStateChanged')).toBe('order-event');
    expect(profileForMessageType('CustomerEmailVerified')).toBe('customer-event');
    expect(profileForMessageType('ProductPublished')).toBeUndefined();
  });

  it('decides which templates fit a trigger', () => {
    const order = (messageTypes: string[]) => ({ resourceTypeId: 'order' as const, messageTypes });
    expect(templateFitsTrigger('order-event', order(['OrderCreated', 'OrderStateChanged']))).toBe(true);
    expect(templateFitsTrigger('order-confirmation', order(['OrderCreated', 'OrderImported']))).toBe(true);
    expect(templateFitsTrigger('order-confirmation', order(['OrderCreated', 'OrderStateChanged']))).toBe(false);
    expect(templateFitsTrigger('customer-event', order(['OrderCreated']))).toBe(false);
    expect(templateFitsTrigger('order-confirmation', order([]))).toBe(false);
    expect(
      templateFitsTrigger('customer-event', { resourceTypeId: 'customer-password-token', messageTypes: ['CustomerPasswordTokenCreated'] })
    ).toBe(true);
  });
});
