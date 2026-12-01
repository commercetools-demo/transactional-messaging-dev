import { validateProviders, validateResendCredentials } from '../../src/connector/validate-providers';
import type { ChannelConfiguration } from '../../src/utils/config.utils';

const mockRequest = jest.fn();
const mockFetchAccount = jest.fn();
const mockFetchService = jest.fn();

const mockSetDataResidency = jest.fn();

jest.mock('@sendgrid/client', () => ({
  __esModule: true,
  Client: jest.fn().mockImplementation(() => ({
    setApiKey: jest.fn(),
    setDataResidency: (...args: unknown[]) => mockSetDataResidency(...args),
    request: (...args: unknown[]) => mockRequest(...args),
  })),
}));

jest.mock('twilio', () => ({
  __esModule: true,
  default: jest.fn(() => ({
    api: { v2010: { accounts: () => ({ fetch: (...args: unknown[]) => mockFetchAccount(...args) }) } },
    messaging: { v1: { services: () => ({ fetch: (...args: unknown[]) => mockFetchService(...args) }) } },
  })),
}));

const emailChannel = {
  provider: 'sendgrid' as const,
  apiKey: 'SG.secret-key',
  from: 'shop@example.com',
  dataResidency: 'global' as const,
};
const smsChannel = {
  accountSid: 'AC' + 'a'.repeat(32),
  apiKeySid: 'SK' + 'b'.repeat(32),
  apiKeySecret: 'secret',
  messagingServiceSid: 'MG' + 'c'.repeat(32),
};

const config = (overrides: Partial<ChannelConfiguration> = {}): ChannelConfiguration => ({
  defaultLocale: 'en-US',
  ...overrides,
});

describe('validateProviders', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('skips channels that are not configured', async () => {
    await validateProviders(config({}));
    expect(mockRequest).not.toHaveBeenCalled();
  });

  it('does not need a SendGrid key for SMS any more', async () => {
    mockFetchAccount.mockResolvedValue({});
    mockFetchService.mockResolvedValue({});
    await expect(validateProviders(config({ sms: smsChannel }))).resolves.toBeUndefined();
    expect(mockRequest).not.toHaveBeenCalled();
  });

  it('accepts a SendGrid key with mail.send', async () => {
    mockRequest.mockResolvedValue([{ statusCode: 200 }, { scopes: ['mail.send', 'alerts.read'] }]);
    await expect(validateProviders(config({ email: emailChannel }))).resolves.toBeUndefined();
  });

  it('fails on a SendGrid 401 without printing the key', async () => {
    mockRequest.mockResolvedValue([{ statusCode: 401 }, {}]);
    const error = (await validateProviders(config({ email: emailChannel })).catch((e: unknown) => e)) as Error;
    expect(error.message).toBe('SendGrid credential check failed (HTTP 401)');
    expect(error.message).not.toContain('secret-key');
  });

  it('fails when the SendGrid key lacks mail.send', async () => {
    mockRequest.mockResolvedValue([{ statusCode: 200 }, { scopes: ['alerts.read'] }]);
    await expect(validateProviders(config({ email: emailChannel }))).rejects.toThrow(
      'SendGrid API key does not include the mail.send permission'
    );
  });

  it('checks the Twilio account and the Messaging Service', async () => {
    mockFetchAccount.mockResolvedValue({});
    mockFetchService.mockResolvedValue({});
    await validateProviders(config({ sms: smsChannel }));
    expect(mockFetchAccount).toHaveBeenCalled();
    expect(mockFetchService).toHaveBeenCalled();
  });

  it('fails on a Twilio 401', async () => {
    mockFetchAccount.mockRejectedValue(Object.assign(new Error('auth'), { status: 401 }));
    await expect(validateProviders(config({ sms: { ...smsChannel, messagingServiceSid: undefined } }))).rejects.toThrow(
      'Twilio credential check failed (HTTP 401)'
    );
  });

  it('checks the key against the EU API when the data residency is eu, like sending does', async () => {
    mockSetDataResidency.mockClear();
    mockRequest.mockRejectedValueOnce({ code: 401 });
    await expect(
      validateProviders(config({ email: { ...emailChannel, dataResidency: 'eu' } }))
    ).rejects.toThrow('SendGrid credential check failed on the EU API (SENDGRID_DATA_RESIDENCY=eu) (HTTP 401)');
    expect(mockSetDataResidency).toHaveBeenCalledWith('eu');
  });

  it('uses the global API by default', async () => {
    mockSetDataResidency.mockClear();
    mockRequest.mockResolvedValueOnce([{ statusCode: 200 }, { scopes: ['mail.send'] }]);
    await validateProviders(config({ email: emailChannel }));
    expect(mockSetDataResidency).not.toHaveBeenCalled();
  });

  describe('Resend', () => {
    const resendChannel = { provider: 'resend' as const, apiKey: 're_secret', from: 'shop@example.com' };
    const respond = (status: number, body: unknown) =>
      jest.fn().mockResolvedValue({ ok: status < 300, status, json: async () => body });

    it('accepts a full-access key when the sender domain is verified', async () => {
      const fetchImpl = respond(200, { data: [{ name: 'example.com', status: 'verified' }] });
      await expect(validateResendCredentials('re_secret', 'shop@example.com', fetchImpl)).resolves.toBeUndefined();
      expect(fetchImpl).toHaveBeenCalledWith('https://api.resend.com/domains', {
        headers: { Authorization: 'Bearer re_secret' },
      });
    });

    it('accepts a sending-only key, which may not read domains', async () => {
      const fetchImpl = respond(401, { name: 'restricted_api_key', message: 'This API key is restricted to only send emails' });
      await expect(validateResendCredentials('re_secret', 'shop@example.com', fetchImpl)).resolves.toBeUndefined();
    });

    it('fails on an invalid key without printing it', async () => {
      const fetchImpl = respond(403, { name: 'invalid_api_key' });
      const error = (await validateResendCredentials('re_secret', 'shop@example.com', fetchImpl).catch((e: unknown) => e)) as Error;
      expect(error.message).toBe('Resend credential check failed (HTTP 403)');
      expect(error.message).not.toContain('re_secret');
    });

    it('fails when the sender domain is missing or not verified', async () => {
      await expect(
        validateResendCredentials('re_x', 'shop@example.com', respond(200, { data: [{ name: 'other.com', status: 'verified' }] }))
      ).rejects.toThrow('The SENDER_EMAIL_ADDRESS domain example.com is not added in Resend');
      await expect(
        validateResendCredentials('re_x', 'shop@example.com', respond(200, { data: [{ name: 'example.com', status: 'pending' }] }))
      ).rejects.toThrow('is not verified in Resend (status pending)');
    });

    it('is used instead of the SendGrid check when the provider is resend', async () => {
      const original = global.fetch;
      global.fetch = respond(401, { name: 'restricted_api_key' }) as unknown as typeof fetch;
      try {
        await validateProviders(config({ email: resendChannel }));
      } finally {
        global.fetch = original;
      }
      expect(mockRequest).not.toHaveBeenCalled();
    });
  });
});
