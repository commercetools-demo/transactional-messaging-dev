import { readChannelConfiguration } from '../utils/config.utils';
import { createResendEmailProvider } from './resend.email-provider';
import { createSendGridEmailProvider } from './sendgrid.email-provider';
import { createTwilioSmsProvider } from './twilio.sms-provider';
import type { EmailProvider, SmsProvider } from './types';

export type Providers = { email?: EmailProvider; sms?: SmsProvider };

/** Per-call budget for each provider: the event must be acknowledged within about 10 seconds. */
const PROVIDER_TIMEOUT_MS = 4000;

let cached: Providers | undefined;

/** Builds the providers for the channels that are configured. Configuration errors throw. */
export const getProviders = (): Providers => {
  if (cached) return cached;
  const configuration = readChannelConfiguration();
  const providers: Providers = {};
  const email = configuration.email;
  if (email?.provider === 'resend') {
    providers.email = createResendEmailProvider({
      apiKey: email.apiKey,
      from: email.from,
      timeoutMs: PROVIDER_TIMEOUT_MS,
    });
  } else if (email) {
    providers.email = createSendGridEmailProvider({
      apiKey: email.apiKey,
      from: email.from,
      dataResidency: email.dataResidency,
      timeoutMs: PROVIDER_TIMEOUT_MS,
    });
  }
  if (configuration.sms) {
    providers.sms = createTwilioSmsProvider({ ...configuration.sms, timeoutMs: PROVIDER_TIMEOUT_MS });
  }
  cached = providers;
  return providers;
};

/** Tests only. */
export const resetProvidersForTests = (): void => {
  cached = undefined;
};
