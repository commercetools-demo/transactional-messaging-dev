import type { Channel, NotificationKey } from './keys';
import { mappingKey, type NotificationMapping } from '../mappings/notification-mapping';

export type TemplateResolution =
  | { type: 'template'; templateKey: string }
  | { type: 'skip'; reason: 'disabled' | 'no-template' | 'mapping-outdated' };

/**
 * Which template a notification sends on a channel:
 *  Mapping exists and enabled              → its template
 *  Mapping exists and disabled             → nothing
 *  Mapping from an earlier version         → nothing; it must be pointed at a template again
 *  No mapping                              → nothing
 */
export const resolveTemplate = (
  notification: NotificationKey,
  channel: Channel,
  mappings: ReadonlyMap<string, NotificationMapping>,
  outdated: ReadonlySet<string> = new Set()
): TemplateResolution => {
  const key = mappingKey(notification, channel);
  const mapping = mappings.get(key);
  if (mapping) {
    if (!mapping.enabled) return { type: 'skip', reason: 'disabled' };
    return { type: 'template', templateKey: mapping.templateKey };
  }
  if (outdated.has(key)) return { type: 'skip', reason: 'mapping-outdated' };
  return { type: 'skip', reason: 'no-template' };
};
