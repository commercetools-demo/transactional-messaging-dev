import { resolveTemplate } from '../../src/notifications/resolve';
import type { NotificationMapping } from '../../src/mappings/notification-mapping';

const mapping = (enabled: boolean): NotificationMapping => ({
  schemaVersion: 3,
  notification: 'order-confirmation',
  channel: 'email',
  enabled,
  templateKey: 'template-1',
});

const mappingsWith = (...items: Array<[string, NotificationMapping]>) => new Map(items);

describe('resolveTemplate', () => {
  it('uses the template of an enabled mapping', () => {
    expect(
      resolveTemplate('order-confirmation', 'email', mappingsWith(['order-confirmation-email', mapping(true)]))
    ).toEqual({ type: 'template', templateKey: 'template-1' });
  });

  it('sends nothing when the merchant disabled the mapping', () => {
    expect(
      resolveTemplate('order-confirmation', 'email', mappingsWith(['order-confirmation-email', mapping(false)]))
    ).toEqual({ type: 'skip', reason: 'disabled' });
  });

  it('reports a mapping from an earlier version', () => {
    expect(
      resolveTemplate('order-confirmation', 'email', new Map(), new Set(['order-confirmation-email']))
    ).toEqual({ type: 'skip', reason: 'mapping-outdated' });
  });

  it('sends nothing when there is no mapping', () => {
    expect(resolveTemplate('order-confirmation', 'email', new Map())).toEqual({ type: 'skip', reason: 'no-template' });
  });
});
