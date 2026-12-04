import type { NotificationRule } from '../../shared/rules-engine';

export type ConvertResult =
  | { ok: true; created: number }
  | { ok: false; created: number; failedName: string; message: string };

/**
 * Saves the converted rules, then makes sure their message types are listened to, then switches the mode.
 * Stops before the mode switch when any save fails, so the connector keeps using mappings.
 * Mappings are not deleted: switching back restores the previous behaviour.
 */
export const convertMappingsToRules = async (deps: {
  rules: NotificationRule[];
  newKey: () => string;
  saveRule: (key: string, rule: NotificationRule) => Promise<void>;
  ensureListening: (rules: NotificationRule[]) => Promise<void>;
  setMode: (mode: 'rules') => Promise<void>;
}): Promise<ConvertResult> => {
  let created = 0;
  for (const rule of deps.rules) {
    try {
      await deps.saveRule(deps.newKey(), rule);
      created += 1;
    } catch (error) {
      return {
        ok: false,
        created,
        failedName: rule.name,
        message: error instanceof Error ? error.message : String(error),
      };
    }
  }
  try {
    await deps.ensureListening(deps.rules);
    await deps.setMode('rules');
  } catch (error) {
    return {
      ok: false,
      created,
      failedName: '',
      message: error instanceof Error ? error.message : String(error),
    };
  }
  return { ok: true, created };
};
