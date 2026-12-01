import 'dotenv/config';
import { reportFailure } from './script-failure';
import { createApiRoot } from '../client/create.client';
import { deleteSubscription } from './subscription';

async function run(): Promise<void> {
  try {
    const removed = await deleteSubscription(createApiRoot());
    process.stdout.write(removed ? 'Subscription removed.\n' : 'No subscription to remove.\n');
  } catch (error) {
    reportFailure('Pre-undeploy', error);
  }
}

void run();
