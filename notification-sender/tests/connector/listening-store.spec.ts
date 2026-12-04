import { loadListeningSettings } from '../../src/connector/listening-store';
import { DEFAULT_LISTENING, LISTENING_KEY, SETTINGS_CONTAINER } from '../../src/rules-engine/listening/listening';

const makeApiRoot = (get: () => Promise<unknown>) => {
  const post = jest.fn(() => ({ execute: () => Promise.resolve({}) }));
  const apiRoot = {
    customObjects: () => ({
      withContainerAndKey: () => ({ get: () => ({ execute: get }) }),
      post,
    }),
  } as never;
  return { apiRoot, post };
};

describe('loadListeningSettings', () => {
  it('returns valid stored settings', async () => {
    const stored = { schemaVersion: 1, messages: [{ resourceTypeId: 'order', types: ['OrderCreated'] }] };
    const { apiRoot, post } = makeApiRoot(async () => ({ body: { value: stored } }));
    await expect(loadListeningSettings(apiRoot)).resolves.toEqual({ settings: stored, source: 'stored', errors: [] });
    expect(post).not.toHaveBeenCalled();
  });

  it('writes the defaults when nothing is stored', async () => {
    const { apiRoot, post } = makeApiRoot(() => Promise.reject({ statusCode: 404 }));
    const result = await loadListeningSettings(apiRoot);
    expect(result).toMatchObject({ settings: DEFAULT_LISTENING, source: 'created-default' });
    expect(post).toHaveBeenCalledWith({
      body: { container: SETTINGS_CONTAINER, key: LISTENING_KEY, value: DEFAULT_LISTENING },
    });
  });

  it('uses the defaults but does not overwrite an invalid stored value', async () => {
    const { apiRoot, post } = makeApiRoot(async () => ({ body: { value: { schemaVersion: 1, messages: [{ resourceTypeId: 'order', types: [] }] } } }));
    const result = await loadListeningSettings(apiRoot);
    expect(result.source).toBe('invalid-stored');
    expect(result.settings).toBe(DEFAULT_LISTENING);
    expect(result.errors).toHaveLength(1);
    expect(post).not.toHaveBeenCalled();
  });

  it('throws on any other error so the deployment fails', async () => {
    const { apiRoot } = makeApiRoot(() => Promise.reject({ statusCode: 500 }));
    await expect(loadListeningSettings(apiRoot)).rejects.toEqual({ statusCode: 500 });
  });
});
