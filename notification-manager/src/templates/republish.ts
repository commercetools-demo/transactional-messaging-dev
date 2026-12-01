import type { StoredTemplate } from '../hooks/use-templates';
import type { NotificationTemplate } from '../shared/templates/notification-template';
import { compileMjml, type loadMjml } from './preview';
import { partMap, resolveIncludes, type TemplatePart } from './parts';

type Compiler = Awaited<ReturnType<typeof loadMjml>>;

export type RepublishResult = {
  updated: string[];
  failed: Array<{ key: string; message: string }>;
};

/**
 * Templates store compiled HTML with every part already copied in. After a part changes, each template
 * that uses it is compiled again from its MJML and saved, so what is sent matches the part.
 */
export const republishTemplates = async ({
  keys,
  templates,
  parts,
  save,
  compile,
}: {
  keys: ReadonlyArray<string>;
  templates: ReadonlyArray<StoredTemplate>;
  parts: ReadonlyArray<TemplatePart>;
  save: (key: string, template: NotificationTemplate) => Promise<void>;
  compile: Compiler;
}): Promise<RepublishResult> => {
  const available = partMap(parts);
  const byKey = new Map(
    templates.map((stored) => [stored.key, stored.template])
  );
  const result: RepublishResult = { updated: [], failed: [] };
  for (const key of keys) {
    try {
      const template = byKey.get(key);
      if (template?.channel !== 'email')
        throw new Error('It is not an email template.');
      const resolved = resolveIncludes(template.mjml, available);
      if (resolved.errors.length > 0)
        throw new Error(resolved.errors.join(' '));
      const compiled = compileMjml(compile, resolved.mjml);
      if (compiled.html === undefined)
        throw new Error(compiled.errors.join(' '));
      await save(key, { ...template, html: compiled.html });
      result.updated.push(key);
    } catch (error) {
      result.failed.push({
        key,
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }
  return result;
};
