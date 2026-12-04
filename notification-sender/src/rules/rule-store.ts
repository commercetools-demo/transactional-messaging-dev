import { createApiRoot } from '../client/create.client';
import { logger } from '../utils/logger.utils';
import { RULES_CONTAINER, parseNotificationRule } from '../rules-engine/rules/rule';
import type { StoredRule } from '../rules-engine/rules/select-actions';

/** One page. A merchant has a handful of rules; more than this would be ignored, so that is logged. */
const PAGE_LIMIT = 500;

export type LoadedRules = { rules: StoredRule[]; invalidKeys: string[] };

/**
 * All rules in RULES_CONTAINER, parsed. Invalid ones are skipped and logged by key with their error list
 * (errors name fields and codes, never customer data).
 */
export const loadRules = async (): Promise<LoadedRules> => {
  const { body } = await createApiRoot()
    .customObjects()
    .withContainer({ container: RULES_CONTAINER })
    .get({ queryArgs: { limit: PAGE_LIMIT } })
    .execute();
  if (body.results.length >= PAGE_LIMIT) {
    logger.warn('Rule limit reached, further rules are ignored', { limit: PAGE_LIMIT });
  }
  const rules: StoredRule[] = [];
  const invalidKeys: string[] = [];
  for (const object of body.results) {
    const parsed = parseNotificationRule(object.value);
    if (parsed.ok) {
      rules.push({ key: object.key, rule: parsed.rule });
    } else {
      invalidKeys.push(object.key);
      logger.warn('Ignoring invalid notification rule', { key: object.key, errors: parsed.errors });
    }
  }
  return { rules, invalidKeys };
};
