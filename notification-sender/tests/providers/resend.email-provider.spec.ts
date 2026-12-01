import { createResendEmailProvider } from '../../src/providers/resend.email-provider';
import type { Correlation } from '../../src/providers/types';

const correlation: Correlation = { messageId: 'msg-1', resourceId: 'order-1', notification: 'order-confirmation' };
const input = { to: ['jane@example.com'], subject: 'Order 1001', html: '<p>Hi</p>', correlation };

const provider = (fetchImpl: jest.Mock, timeoutMs = 4000) =>
  createResendEmailProvider({
    apiKey: 're_test',
    from: 'shop@example.com',
    timeoutMs,
    fetchImpl: fetchImpl as unknown as typeof fetch,
  });

describe('Resend email provider', () => {
  it('posts the rendered email with an idempotency key derived from the commercetools message', async () => {
    const fetchImpl = jest.fn().mockResolvedValue({ ok: true, status: 200 });
    await provider(fetchImpl).send(input);

    const [url, request] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://api.resend.com/emails');
    expect(request.method).toBe('POST');
    expect(request.headers).toEqual({
      Authorization: 'Bearer re_test',
      'Content-Type': 'application/json',
      'Idempotency-Key': 'msg-1-email',
    });
    expect(JSON.parse(request.body)).toEqual({
      from: 'shop@example.com',
      to: ['jane@example.com'],
      subject: 'Order 1001',
      html: '<p>Hi</p>',
      tags: [{ name: 'notification', value: 'order-confirmation' }],
    });
  });

  it('treats 429 and 5xx as transient, other errors as permanent', async () => {
    for (const [status, kind] of [
      [429, 'transient'],
      [503, 'transient'],
      [422, 'permanent'],
      [401, 'permanent'],
    ] as const) {
      const fetchImpl = jest.fn().mockResolvedValue({ ok: false, status });
      await expect(provider(fetchImpl).send(input)).rejects.toMatchObject({
        kind,
        provider: 'resend',
        message: `Resend responded ${status}`,
      });
    }
  });

  it('treats a network error and a timeout as transient', async () => {
    await expect(provider(jest.fn().mockRejectedValue(new Error('ECONNRESET'))).send(input)).rejects.toMatchObject({
      kind: 'transient',
      message: 'Resend request failed',
    });
    await expect(provider(jest.fn(() => new Promise(() => undefined)), 10).send(input)).rejects.toMatchObject({
      kind: 'transient',
      message: 'Resend request timed out',
    });
  });
});
