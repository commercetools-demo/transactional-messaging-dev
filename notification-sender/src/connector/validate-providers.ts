import { Client } from '@sendgrid/client';
import twilio from 'twilio';
import type { ChannelConfiguration } from '../utils/config.utils';

/** HTTP status from either SDK: SendGrid uses `code`, Twilio uses `status`. */
const statusOf = (error: unknown): string => {
  const e = error as { statusCode?: unknown; status?: unknown; code?: unknown };
  for (const candidate of [e?.statusCode, e?.status, e?.code]) {
    if (typeof candidate === 'number') return String(candidate);
  }
  return 'no response';
};

/**
 * Checks the SendGrid key and that it holds the mail.send permission. It calls the same regional API as sending does, so a key that does not
 * belong to the configured data residency fails here instead of at the first send.
 * Error messages name the status and the residency, never the key.
 */
export const validateSendGridCredentials = async (
  apiKey: string,
  requiredScopes: readonly string[] = ['mail.send'],
  dataResidency: 'global' | 'eu' = 'global'
): Promise<void> => {
  const client = new Client();
  client.setApiKey(apiKey);
  if (dataResidency === 'eu') client.setDataResidency('eu');
  const where = dataResidency === 'eu' ? ' on the EU API (SENDGRID_DATA_RESIDENCY=eu)' : '';
  let statusCode: number;
  let scopes: unknown;
  try {
    const [response, body] = await client.request({ method: 'GET', url: '/v3/scopes' });
    statusCode = response.statusCode;
    scopes = (body as { scopes?: unknown } | undefined)?.scopes;
  } catch (error) {
    throw new Error(`SendGrid credential check failed${where} (HTTP ${statusOf(error)})`, { cause: error });
  }
  if (statusCode !== 200) {
    throw new Error(`SendGrid credential check failed${where} (HTTP ${statusCode})`);
  }
  for (const scope of requiredScopes) {
    if (!Array.isArray(scopes) || !scopes.includes(scope)) {
      throw new Error(`SendGrid API key does not include the ${scope} permission`);
    }
  }
};

type SmsConfiguration = NonNullable<ChannelConfiguration['sms']>;

/** Checks the Twilio API key and account, and the Messaging Service when one is configured. */
export const validateTwilioCredentials = async (sms: SmsConfiguration): Promise<void> => {
  const twilioClient = twilio(sms.apiKeySid, sms.apiKeySecret, { accountSid: sms.accountSid, timeout: 10000 });
  try {
    await twilioClient.api.v2010.accounts(sms.accountSid).fetch();
    if (sms.messagingServiceSid) {
      await twilioClient.messaging.v1.services(sms.messagingServiceSid).fetch();
    }
  } catch (error) {
    throw new Error(`Twilio credential check failed (HTTP ${statusOf(error)})`, { cause: error });
  }
};

const RESEND_API_URL = 'https://api.resend.com';

/**
 * Checks a Resend key. A full-access key may list domains, so the sender address's domain must be verified.
 * A sending-only key answers 401 `restricted_api_key` to any read: the key is real, but the domain cannot be
 * checked, so that is accepted. Error messages never contain the key.
 */
export const validateResendCredentials = async (
  apiKey: string,
  senderEmail: string,
  fetchImpl: typeof fetch = fetch
): Promise<void> => {
  let response: Response;
  try {
    response = await fetchImpl(`${RESEND_API_URL}/domains`, { headers: { Authorization: `Bearer ${apiKey}` } });
  } catch (error) {
    throw new Error('Resend credential check failed (no response)', { cause: error });
  }
  const body = (await response.json().catch(() => undefined)) as
    | { name?: unknown; data?: Array<{ name?: unknown; status?: unknown }> }
    | undefined;
  if (response.status === 401 && body?.name === 'restricted_api_key') return;
  if (!response.ok) throw new Error(`Resend credential check failed (HTTP ${response.status})`);

  const domain = senderEmail.split('@')[1]?.toLowerCase();
  const match = (body?.data ?? []).find((entry) => String(entry.name).toLowerCase() === domain);
  if (!match) throw new Error(`The SENDER_EMAIL_ADDRESS domain ${domain} is not added in Resend`);
  if (match.status !== 'verified') {
    throw new Error(`The SENDER_EMAIL_ADDRESS domain ${domain} is not verified in Resend (status ${String(match.status)})`);
  }
};

/** Validates only the channels that are configured. Fails the deployment rather than deploy a connector that cannot send. */
export const validateProviders = async (channels: ChannelConfiguration): Promise<void> => {
  const email = channels.email;
  if (email?.provider === 'resend') {
    await validateResendCredentials(email.apiKey, email.from);
  } else if (email) {
    await validateSendGridCredentials(email.apiKey, ['mail.send'], email.dataResidency);
  }
  if (channels.sms) await validateTwilioCredentials(channels.sms);
};
