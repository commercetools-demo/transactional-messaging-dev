import {
  DEFAULT_LISTENING,
  MESSAGE_TYPES_BY_RESOURCE,
} from '../../shared/rules-engine';
import type { ListeningSettings } from '../../shared/rules-engine';
import {
  diff,
  isListening,
  messageTypeLabel,
  toggleResource,
  toggleType,
} from './listening-helpers';

const empty: ListeningSettings = { schemaVersion: 1, messages: [] };

describe('listening helpers', () => {
  it('toggles one type on and off', () => {
    const on = toggleType(empty, 'order', 'OrderCreated');
    expect(on.messages).toEqual([
      { resourceTypeId: 'order', types: ['OrderCreated'] },
    ]);
    expect(isListening(on, 'order', 'OrderCreated')).toBe(true);
    expect(toggleType(on, 'order', 'OrderCreated')).toEqual(empty);
  });

  it('removes the entry when the last type is unticked, never leaving types: []', () => {
    const result = toggleType(DEFAULT_LISTENING, 'customer', 'CustomerCreated');
    expect(
      result.messages.find((m) => m.resourceTypeId === 'customer')
    ).toBeUndefined();
    expect(result.messages.every((m) => m.types.length > 0)).toBe(true);
  });

  it('"all" lists every catalog type explicitly', () => {
    const all = toggleResource(empty, 'order', true);
    expect(all.messages[0].types).toEqual([...MESSAGE_TYPES_BY_RESOURCE.order]);
    expect(toggleResource(all, 'order', false)).toEqual(empty);
  });

  it('ignores types outside the catalog', () => {
    expect(toggleType(empty, 'order', 'ProductPublished')).toEqual(empty);
  });

  it('labels message types', () => {
    expect(messageTypeLabel('OrderShipmentStateChanged', 'order')).toBe(
      'Order Shipment State Changed'
    );
    expect(
      messageTypeLabel(
        'CustomerPasswordTokenCreated',
        'customer-password-token'
      )
    ).toBe('Customer Password Token Created');
  });

  it('lists what differs from the live subscription', () => {
    const live = [
      { resourceTypeId: 'order', types: ['OrderCreated', 'OrderDeleted'] },
    ];
    const settings = toggleType(empty, 'order', 'OrderCreated');
    expect(diff(settings, live)).toEqual({
      added: [],
      removed: ['order:OrderDeleted'],
    });
    expect(
      diff(toggleType(settings, 'order', 'OrderImported'), live).added
    ).toEqual(['order:OrderImported']);
  });
});
