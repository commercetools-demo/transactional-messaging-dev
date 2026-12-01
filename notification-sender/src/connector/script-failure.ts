/**
 * Text for a failed connector script: the error message plus, for a configuration error, every problem it
 * lists (each names a variable, never its value). Request details carried by error objects are left out.
 */
export const describeFailure = (error: unknown): string => {
  const { message, errors } = (error ?? {}) as { message?: unknown; errors?: unknown };
  const lines = [typeof message === 'string' && message ? message : String(error)];
  if (Array.isArray(errors)) {
    for (const item of errors) {
      const detail = (item as { message?: unknown } | null)?.message;
      if (typeof detail === 'string') lines.push(`- ${detail}`);
    }
  }
  return lines.join('\n');
};

/** Connect shows only standard output in its script logs, so the failure goes to both streams. */
export const reportFailure = (script: string, error: unknown): void => {
  const text = `${script} failed: ${describeFailure(error)}\n`;
  process.stdout.write(text);
  process.stderr.write(text);
  process.exitCode = 1;
};
