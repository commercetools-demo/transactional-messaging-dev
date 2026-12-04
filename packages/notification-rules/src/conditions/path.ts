// Source: packages/notification-rules. Copied into the apps by tools/sync-shared.mjs.
import type { RuleContext } from '../context/rule-context';

const FORBIDDEN = new Set(['__proto__', 'prototype', 'constructor']);

/** Reads a dot path from the context. Only own properties are walked; arrays are not indexed. */
export const readPath = (context: RuleContext, path: string): unknown => {
  let current: unknown = context;
  for (const segment of path.split('.')) {
    if (FORBIDDEN.has(segment)) return undefined;
    if (current === null || typeof current !== 'object' || Array.isArray(current)) return undefined;
    if (!Object.prototype.hasOwnProperty.call(current, segment)) return undefined;
    current = (current as Record<string, unknown>)[segment];
  }
  return current;
};
