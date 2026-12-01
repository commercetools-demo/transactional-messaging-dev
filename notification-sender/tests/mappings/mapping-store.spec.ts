import { loadMappings } from '../../src/mappings/mapping-store';

const mockExecute = jest.fn();

jest.mock('../../src/client/create.client', () => ({
  createApiRoot: () => ({
    customObjects: () => ({
      withContainer: () => ({ get: () => ({ execute: () => mockExecute() }) }),
    }),
  }),
}));
jest.mock('../../src/utils/logger.utils', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const emailObject = {
  key: 'order-confirmation-email',
  value: {
    schemaVersion: 3,
    notification: 'order-confirmation',
    channel: 'email',
    enabled: true,
    templateKey: 'b2f8c9a1-email',
  },
};
const smsObject = {
  key: 'order-confirmation-sms',
  value: {
    schemaVersion: 3,
    notification: 'order-confirmation',
    channel: 'sms',
    enabled: false,
    templateKey: 'b2f8c9a1-sms',
  },
};

describe('loadMappings', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('loads valid templates keyed by their Custom Object key', async () => {
    mockExecute.mockResolvedValue({ body: { results: [emailObject, smsObject] } });
    const { mappings, outdated } = await loadMappings();
    expect([...mappings.keys()].sort()).toEqual(['order-confirmation-email', 'order-confirmation-sms']);
    expect(mappings.get('order-confirmation-sms')?.enabled).toBe(false);
    expect(outdated.size).toBe(0);
  });

  it('ignores invalid values', async () => {
    mockExecute.mockResolvedValue({ body: { results: [{ key: 'order-confirmation-email', value: { schemaVersion: 9 } }] } });
    expect((await loadMappings()).mappings.size).toBe(0);
  });

  it('ignores an object whose key does not match its content', async () => {
    mockExecute.mockResolvedValue({ body: { results: [{ ...smsObject, key: 'order-confirmation-email' }] } });
    expect((await loadMappings()).mappings.size).toBe(0);
  });

  it('returns an empty map for an empty container', async () => {
    mockExecute.mockResolvedValue({ body: { results: [] } });
    expect((await loadMappings()).mappings.size).toBe(0);
  });

  it('reports mappings from an earlier version, which pointed to SendGrid templates', async () => {
    mockExecute.mockResolvedValue({
      body: {
        results: [
          {
            key: 'order-confirmation-email',
            value: { schemaVersion: 2, notification: 'order-confirmation', channel: 'email', enabled: true, templateId: 'd-0123456789abcdef0123456789abcdef' },
          },
        ],
      },
    });
    const { mappings, outdated } = await loadMappings();
    expect(mappings.size).toBe(0);
    expect([...outdated]).toEqual(['order-confirmation-email']);
  });
});
