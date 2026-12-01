import { DeliveryError, type EmailProvider } from './types';
import { withTimeout } from './timeout';

export const RESEND_API_URL = 'https://api.resend.com';

export type ResendOptions = {
  apiKey: string;
  from: string;
  timeoutMs: number;
  /** Tests only. */
  fetchImpl?: typeof fetch;
};

export const toResendError = (status: number): DeliveryError =>
  new DeliveryError(
    `Resend responded ${status}`,
    status === 429 || status >= 500 ? 'transient' : 'permanent',
    'resend',
    status
  );

/**
 * Sends through the Resend REST API with plain fetch (no SDK). The Idempotency-Key is derived from the
 * commercetools message, so a redelivered message is not sent twice within Resend's 24-hour window.
 */
export const createResendEmailProvider = ({
  apiKey,
  from,
  timeoutMs,
  fetchImpl = fetch,
}: ResendOptions): EmailProvider => ({
  async send({ to, subject, html, correlation }) {
    let response: Response;
    try {
      response = await withTimeout(
        fetchImpl(`${RESEND_API_URL}/emails`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            'Idempotency-Key': `${correlation.messageId}-email`,
          },
          body: JSON.stringify({
            from,
            to,
            subject,
            html,
            // Tag values allow letters, numbers, underscores and dashes only.
            tags: [{ name: 'notification', value: correlation.notification }],
          }),
        }),
        timeoutMs,
        () => new DeliveryError('Resend request timed out', 'transient', 'resend')
      );
    } catch (error) {
      if (error instanceof DeliveryError) throw error;
      throw new DeliveryError('Resend request failed', 'transient', 'resend');
    }
    // The response body is not read on failure: it can echo the request.
    if (!response.ok) throw toResendError(response.status);
  },
});
