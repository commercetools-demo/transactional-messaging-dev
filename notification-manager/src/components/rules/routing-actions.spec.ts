import type { NotificationRule } from '../../shared/rules-engine';
import { emptyCondition } from '../../shared/rules-engine';
import { convertMappingsToRules } from './routing-actions';

const rule = (name: string): NotificationRule => ({
  schemaVersion: 1,
  name,
  enabled: true,
  priority: 10,
  trigger: { resourceTypeId: 'order', messageTypes: ['OrderCreated'] },
  condition: emptyCondition('r'),
  actions: [{ channel: 'email', templateKey: 'tpl' }],
});

const deps = () => ({
  newKey: jest.fn(() => 'k'),
  saveRule: jest.fn().mockResolvedValue(undefined),
  ensureListening: jest.fn().mockResolvedValue(undefined),
  setMode: jest.fn().mockResolvedValue(undefined),
});

describe('convertMappingsToRules', () => {
  it('saves every rule, then listening, then switches the mode', async () => {
    const d = deps();
    const result = await convertMappingsToRules({
      ...d,
      rules: [rule('a'), rule('b')],
    });
    expect(result).toEqual({ ok: true, created: 2 });
    expect(d.saveRule).toHaveBeenCalledTimes(2);
    expect(d.ensureListening).toHaveBeenCalledTimes(1);
    expect(d.setMode).toHaveBeenCalledWith('rules');
  });

  it('stops before switching the mode when a save fails, and says what was saved', async () => {
    const d = deps();
    d.saveRule
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('boom'));
    const result = await convertMappingsToRules({
      ...d,
      rules: [rule('a'), rule('b'), rule('c')],
    });
    expect(result).toEqual({
      ok: false,
      created: 1,
      failedName: 'b',
      message: 'boom',
    });
    expect(d.setMode).not.toHaveBeenCalled();
    expect(d.ensureListening).not.toHaveBeenCalled();
  });

  it('does not switch the mode when updating the listening settings fails', async () => {
    const d = deps();
    d.ensureListening.mockRejectedValue(new Error('no scope'));
    const result = await convertMappingsToRules({ ...d, rules: [rule('a')] });
    expect(result).toMatchObject({
      ok: false,
      created: 1,
      message: 'no scope',
    });
    expect(d.setMode).not.toHaveBeenCalled();
  });
});
