/** The HTTP status carried by an SDK error, if any. */
export const statusOf = (error: unknown): number | undefined => {
  const e = error as { statusCode?: unknown; body?: { statusCode?: unknown } };
  for (const candidate of [e?.statusCode, e?.body?.statusCode]) {
    if (typeof candidate === 'number') return candidate;
  }
  return undefined;
};
