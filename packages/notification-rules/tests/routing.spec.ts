import { DEFAULT_ROUTING, parseRoutingSettings } from '../src';

describe('routing settings', () => {
  it('defaults to mappings', () => expect(DEFAULT_ROUTING.mode).toBe('mappings'));
  it('parses both modes', () => {
    expect(parseRoutingSettings({ schemaVersion: 1, mode: 'rules' })).toEqual({ schemaVersion: 1, mode: 'rules' });
    expect(parseRoutingSettings({ schemaVersion: 1, mode: 'mappings' })?.mode).toBe('mappings');
  });
  it('rejects anything else', () => {
    for (const value of [null, 'rules', [], {}, { schemaVersion: 2, mode: 'rules' }, { schemaVersion: 1, mode: 'all' }, { schemaVersion: 1 }]) {
      expect(parseRoutingSettings(value)).toBeUndefined();
    }
  });
});
