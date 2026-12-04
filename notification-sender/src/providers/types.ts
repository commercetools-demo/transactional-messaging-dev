import type { DataProfile } from '../rules-engine/catalog/data-profiles';

export type FailureKind = 'transient' | 'permanent';

/** Thrown by providers. The message never contains recipients, bodies or response bodies. */
export class DeliveryError extends Error {
  constructor(
    message: string,
    readonly kind: FailureKind,
    readonly provider: 'sendgrid' | 'resend' | 'twilio',
    readonly providerCode?: string | number
  ) {
    super(message);
    this.name = 'DeliveryError';
  }
}

/** Identifiers only. This object is logged. */
export type Correlation = { messageId: string; resourceId: string; notification: DataProfile };

/** A rendered email. The connector fills in the template itself, so every provider sends finished HTML. */
export interface EmailProvider {
  send(input: { to: string[]; subject: string; html: string; correlation: Correlation }): Promise<void>;
}

export interface SmsProvider {
  /** `to` must already be E.164. */
  send(input: { to: string; body: string; correlation: Correlation }): Promise<{ sid: string }>;
}
