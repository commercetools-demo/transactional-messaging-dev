import 'dotenv/config';
import { reportFailure } from './script-failure';
import { createApiRoot } from '../client/create.client';
import { buildDestination } from './destination';
import { ensureSubscription } from './subscription';
import { validateProviders } from './validate-providers';
import { readChannelConfiguration } from '../utils/config.utils';

async function run(): Promise<void> {
  try {
    const channels = readChannelConfiguration();
    const enabled = [channels.email && `email (${channels.email.provider})`, channels.sms && 'SMS (Twilio)']
      .filter(Boolean)
      .join(' and ');
    process.stdout.write(`Channels configured: ${enabled}.\n`);
    // Fail the deployment when a configured channel cannot authenticate.
    await validateProviders(channels);
    process.stdout.write('Provider credentials accepted.\n');
    const destination = buildDestination(process.env);
    const outcome = await ensureSubscription(createApiRoot(), destination);
    process.stdout.write(`Subscription ${outcome}.\n`);
  } catch (error) {
    reportFailure('Post-deploy', error);
  }
}

void run();
