import request from 'supertest';
import app from '../../src/app';
import { baseMessage, pubSubBody } from '../helpers';
import { getOrderById } from '../../src/ctp/order';
import { getCustomerById } from '../../src/ctp/customer';
import { logger } from '../../src/utils/logger.utils';
import { loadMappings } from '../../src/mappings/mapping-store';
import { loadTemplate } from '../../src/templates/template-store';
import { getProviders } from '../../src/providers';
import { DeliveryError } from '../../src/providers/types';
import { loadRoutingSettings } from '../../src/settings/settings-store';
import { loadRules } from '../../src/rules/rule-store';
import { getStateById } from '../../src/ctp/state';

jest.mock('../../src/utils/logger.utils', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));
jest.mock('../../src/ctp/project', () => ({
  getProject: jest.fn(() => Promise.resolve({ languages: ['en-US'] })),
}));
jest.mock('../../src/ctp/order', () => ({ getOrderById: jest.fn() }));
jest.mock('../../src/ctp/customer', () => ({
  getCustomerById: jest.fn(),
  createTokenForVerification: jest.fn(),
  generatePasswordResetToken: jest.fn(),
}));
jest.mock('../../src/mappings/mapping-store', () => ({ loadMappings: jest.fn() }));
jest.mock('../../src/templates/template-store', () => ({ loadTemplate: jest.fn() }));
jest.mock('../../src/utils/localization.utils', () => ({
  loadAdditionalLocalizations: jest.fn(() => Promise.resolve(undefined)),
  formatLocalizedString: jest.fn(),
}));
jest.mock('../../src/providers', () => ({ getProviders: jest.fn() }));
jest.mock('../../src/settings/settings-store', () => ({ loadRoutingSettings: jest.fn() }));
jest.mock('../../src/rules/rule-store', () => ({ loadRules: jest.fn() }));
jest.mock('../../src/ctp/state', () => ({ getStateById: jest.fn() }));

const emailSend = jest.fn();
const smsSend = jest.fn();

const order = {
  id: 'order-1',
  orderNumber: '1001',
  createdAt: '2026-01-01T00:00:00.000Z',
  customerEmail: 'jane@example.com',
  totalPrice: { type: 'centPrecision', centAmount: 4990, currencyCode: 'EUR', fractionDigits: 2 },
  lineItems: [],
  shippingAddress: { firstName: 'Jane', lastName: 'Doe', country: 'DE', mobile: '+491761234567' },
};

const post = (message: unknown) => request(app).post('/notificationSender').send(pubSubBody(message));

const EMAIL_MAPPING_KEY = 'order-confirmation-email';
const EMAIL_MAPPING = {
  schemaVersion: 3,
  notification: 'order-confirmation',
  channel: 'email',
  enabled: true,
  templateKey: 'email-template',
};
const SMS_MAPPING = {
  schemaVersion: 3,
  notification: 'order-confirmation',
  channel: 'sms',
  enabled: true,
  templateKey: 'sms-template',
};
const loaded = (...entries: Array<[string, unknown]>) => ({ mappings: new Map(entries), outdated: new Set() });
const TEMPLATES: Record<string, unknown> = {
  'email-template': {
    schemaVersion: 1,
    channel: 'email',
    name: 'Order confirmation',
    notification: 'order-confirmation',
    subject: 'Order {{orderNumber}}',
    mjml: '',
    html: '<p>Order {{orderNumber}}</p>',
  },
  'sms-template': {
    schemaVersion: 1,
    channel: 'sms',
    name: 'Order SMS',
    notification: 'order-confirmation',
    text: 'Order {{orderNumber}}',
  },
};

describe('POST /notificationSender', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    emailSend.mockResolvedValue(undefined);
    (loadRoutingSettings as jest.Mock).mockResolvedValue({ schemaVersion: 1, mode: 'mappings' });
    smsSend.mockResolvedValue({ sid: 'SM1' });
    (getProviders as jest.Mock).mockReturnValue({ email: { send: emailSend }, sms: { send: smsSend } });
    (loadMappings as jest.Mock).mockResolvedValue(loaded([EMAIL_MAPPING_KEY, EMAIL_MAPPING]));
    (loadTemplate as jest.Mock).mockImplementation(async (key: string) => ({ status: 'found', template: TEMPLATES[key] }));
    process.env.CTP_CLIENT_ID = 'connector-client';
    process.env.SENDER_EMAIL_ADDRESS = 'shop@example.com';
    process.env.SENDGRID_API_KEY = 'SG.test';
    process.env.DEFAULT_LOCALE = 'en-US';
  });

  it('acknowledges with 204 after sending the email confirmation via its mapping', async () => {
    (getOrderById as jest.Mock).mockResolvedValue(order);

    const response = await post(baseMessage());

    expect(response.status).toBe(204);
    expect(getOrderById).toHaveBeenCalledWith('order-1');
    expect(emailSend).toHaveBeenCalledWith(
      expect.objectContaining({
        to: ['jane@example.com'],
        subject: 'Order 1001',
        html: '<p>Order 1001</p>',
      })
    );
  });

  it('sends the SMS too when a merchant SMS template is enabled', async () => {
    (getOrderById as jest.Mock).mockResolvedValue(order);
    (loadMappings as jest.Mock).mockResolvedValue(
      loaded([EMAIL_MAPPING_KEY, EMAIL_MAPPING], ['order-confirmation-sms', SMS_MAPPING])
    );

    const response = await post(baseMessage());

    expect(response.status).toBe(204);
    expect(smsSend).toHaveBeenCalledWith(expect.objectContaining({ to: '+491761234567', body: 'Order 1001' }));
  });

  describe('guest orders missing one recipient', () => {
    const bothMappings = () =>
      (loadMappings as jest.Mock).mockResolvedValue(
        loaded([EMAIL_MAPPING_KEY, EMAIL_MAPPING], ['order-confirmation-sms', SMS_MAPPING])
      );
    const outcome = (channel: string) =>
      (logger.info as jest.Mock).mock.calls.find(
        ([msg, ctx]) => msg === 'Notification outcome' && ctx?.channel === channel
      )?.[1];

    it('sends the SMS and skips the email when the order has no email address', async () => {
      (getOrderById as jest.Mock).mockResolvedValue({ ...order, customerEmail: undefined });
      bothMappings();

      const response = await post(baseMessage());

      expect(response.status).toBe(204);
      expect(smsSend).toHaveBeenCalledTimes(1);
      expect(smsSend).toHaveBeenCalledWith(expect.objectContaining({ to: '+491761234567' }));
      expect(emailSend).not.toHaveBeenCalled();
      expect(logger.error).not.toHaveBeenCalled();
      expect(outcome('email')).toMatchObject({ status: 'skipped', reason: 'no-recipient' });
    });

    it('sends the email and skips the SMS when the order has no phone number', async () => {
      (getOrderById as jest.Mock).mockResolvedValue({
        ...order,
        shippingAddress: { country: 'DE' },
      });
      bothMappings();

      const response = await post(baseMessage());

      expect(response.status).toBe(204);
      expect(emailSend).toHaveBeenCalledTimes(1);
      expect(smsSend).not.toHaveBeenCalled();
      expect(outcome('sms')).toMatchObject({ status: 'skipped', reason: 'no-recipient' });
    });

    it('skips both channels, without an error, when the order has neither', async () => {
      (getOrderById as jest.Mock).mockResolvedValue({
        ...order,
        customerEmail: undefined,
        shippingAddress: { country: 'DE' },
      });
      bothMappings();

      const response = await post(baseMessage());

      expect(response.status).toBe(204);
      expect(emailSend).not.toHaveBeenCalled();
      expect(smsSend).not.toHaveBeenCalled();
      expect(logger.error).not.toHaveBeenCalled();
      expect(outcome('email')).toMatchObject({ status: 'skipped', reason: 'no-recipient' });
      expect(outcome('sms')).toMatchObject({ status: 'skipped', reason: 'no-recipient' });
    });
  });

  it('re-fetches the order and never trusts the payload', async () => {
    (getOrderById as jest.Mock).mockResolvedValue(order);
    await post({ ...baseMessage(), order: { id: 'stale', customerEmail: 'other@example.com' } });
    expect(getOrderById).toHaveBeenCalledWith('order-1');
    expect(emailSend.mock.calls[0][0].to).toEqual(['jane@example.com']);
  });

  it('acknowledges with 200 a message type it does not handle', async () => {
    const response = await post(baseMessage({ type: 'ProductCreated', resource: { typeId: 'product', id: 'p-1' } }));
    expect(response.status).toBe(200);
    expect(emailSend).not.toHaveBeenCalled();
  });

  it('acknowledges with 200 an envelope that is not a Message', async () => {
    const response = await request(app)
      .post('/notificationSender')
      .send({ message: { data: Buffer.from('nope').toString('base64') } });
    expect(response.status).toBe(200);
  });

  it('acknowledges with 200 a change made by the connector itself, so no loop forms', async () => {
    const response = await post(baseMessage({ createdBy: { clientId: 'connector-client' } }));
    expect(response.status).toBe(200);
    expect(getOrderById).not.toHaveBeenCalled();
  });

  it('returns 503 on a network error so the broker retries', async () => {
    (getOrderById as jest.Mock).mockRejectedValue(new Error('socket hang up'));
    expect((await post(baseMessage())).status).toBe(503);
  });

  it('returns 503 when the platform answers 503', async () => {
    (getOrderById as jest.Mock).mockRejectedValue(Object.assign(new Error('x'), { statusCode: 503 }));
    expect((await post(baseMessage())).status).toBe(503);
  });

  it('returns 200 when the order no longer exists, because retrying cannot help', async () => {
    (getOrderById as jest.Mock).mockRejectedValue(Object.assign(new Error('not found'), { statusCode: 404 }));
    expect((await post(baseMessage())).status).toBe(200);
  });

  it('returns 503 when SendGrid is rate limiting, and acknowledges a permanent rejection without retrying', async () => {
    (getOrderById as jest.Mock).mockResolvedValue(order);
    emailSend.mockRejectedValueOnce(new DeliveryError('SendGrid responded 429', 'transient', 'sendgrid', 429));
    expect((await post(baseMessage())).status).toBe(503);

    emailSend.mockRejectedValueOnce(new DeliveryError('SendGrid responded 400', 'permanent', 'sendgrid', 400));
    expect((await post(baseMessage())).status).toBe(204);
  });

  it('returns 204 when SMS succeeded even though email failed transiently', async () => {
    (getOrderById as jest.Mock).mockResolvedValue(order);
    (loadMappings as jest.Mock).mockResolvedValue(
      loaded([EMAIL_MAPPING_KEY, EMAIL_MAPPING], ['order-confirmation-sms', SMS_MAPPING])
    );
    emailSend.mockRejectedValueOnce(new DeliveryError('SendGrid responded 503', 'transient', 'sendgrid', 503));
    expect((await post(baseMessage())).status).toBe(204);
    expect(logger.error).toHaveBeenCalledWith('Notification outcome', expect.objectContaining({ channel: 'email', status: 'failed' }));
  });

  it('never logs the customer email address, phone number or name', async () => {
    (getOrderById as jest.Mock).mockResolvedValue(order);
    (getCustomerById as jest.Mock).mockResolvedValue({ id: 'c-1' });
    await post(baseMessage());
    const logged = JSON.stringify([
      ...(logger.info as jest.Mock).mock.calls,
      ...(logger.error as jest.Mock).mock.calls,
      ...(logger.warn as jest.Mock).mock.calls,
    ]);
    expect(logged).not.toContain('jane@example.com');
    expect(logged).not.toContain('+491761234567');
    expect(logged).not.toContain('Jane');
  });

  describe('rules mode', () => {
    const rule = (overrides: Record<string, unknown>) => ({
      schemaVersion: 1,
      name: 'rule',
      enabled: true,
      priority: 10,
      trigger: { resourceTypeId: 'order', messageTypes: ['OrderCreated'] },
      condition: { kind: 'group', id: 'root', combinator: 'and', conditions: [] },
      actions: [{ channel: 'email', templateKey: 'email-template' }],
      ...overrides,
    });
    const phoneIsSet = {
      kind: 'group',
      id: 'root',
      combinator: 'and',
      conditions: [{ kind: 'comparison', id: 'c1', field: 'recipient.phone', operator: 'isSet' }],
    };
    const useRules = (...rules: Array<[string, unknown]>) => {
      (loadRoutingSettings as jest.Mock).mockResolvedValue({ schemaVersion: 1, mode: 'rules' });
      (loadRules as jest.Mock).mockResolvedValue({
        rules: rules.map(([key, value]) => ({ key, rule: value })),
        invalidKeys: [],
      });
    };
    const infoCall = (message: string) => (logger.info as jest.Mock).mock.calls.find(([m]) => m === message)?.[1];

    beforeEach(() => {
      (getOrderById as jest.Mock).mockResolvedValue({ ...order, customerEmail: undefined });
      (getStateById as jest.Mock).mockResolvedValue({ key: 'picking' });
    });

    it('sends the SMS of a matching rule and skips the email without a rule', async () => {
      useRules(['sms-rule', rule({ condition: phoneIsSet, actions: [{ channel: 'sms', templateKey: 'sms-template' }] })]);
      const response = await post(baseMessage());
      expect(response.status).toBe(204);
      expect(smsSend).toHaveBeenCalledWith(expect.objectContaining({ to: '+491761234567', body: 'Order 1001' }));
      expect(emailSend).not.toHaveBeenCalled();
      expect(infoCall('Rules evaluated')).toMatchObject({
        matched: ['sms-rule'],
        selections: [{ channel: 'sms', ruleKey: 'sms-rule', templateKey: 'sms-template' }],
      });
    });

    it('never logs the email address or phone number', async () => {
      useRules(['sms-rule', rule({ condition: phoneIsSet, actions: [{ channel: 'sms', templateKey: 'sms-template' }] })]);
      (getOrderById as jest.Mock).mockResolvedValue(order);
      await post(baseMessage());
      const logged = JSON.stringify([(logger.info as jest.Mock).mock.calls, (logger.warn as jest.Mock).mock.calls]);
      expect(logged).not.toContain('jane@example.com');
      expect(logged).not.toContain('491761234567');
    });

    it('skips both channels with no-rule when nothing matches', async () => {
      useRules(['sms-rule', rule({ trigger: { resourceTypeId: 'order', messageTypes: ['OrderStateChanged'] } })]);
      const response = await post(baseMessage());
      expect(response.status).toBe(204);
      expect(emailSend).not.toHaveBeenCalled();
      expect(smsSend).not.toHaveBeenCalled();
      const outcomes = (logger.info as jest.Mock).mock.calls.filter(([m]) => m === 'Notification outcome').map(([, c]) => c);
      expect(outcomes).toEqual([
        expect.objectContaining({ channel: 'email', status: 'skipped', reason: 'no-rule' }),
        expect.objectContaining({ channel: 'sms', status: 'skipped', reason: 'no-rule' }),
      ]);
    });

    it('handles a message type that has no dedicated handler through the generic profile', async () => {
      (loadTemplate as jest.Mock).mockImplementation(async (key: string) => ({
        status: 'found',
        template: { ...(TEMPLATES[key] as object), notification: 'order-event', subject: '{{messageType}} {{orderNumber}}' },
      }));
      (getOrderById as jest.Mock).mockResolvedValue(order);
      useRules(['any', rule({ trigger: { resourceTypeId: 'order', messageTypes: ['OrderPaymentStateChanged'] } })]);
      const response = await post(baseMessage({ type: 'OrderPaymentStateChanged' }));
      expect(response.status).toBe(204);
      expect(emailSend).toHaveBeenCalledWith(expect.objectContaining({ subject: 'OrderPaymentStateChanged 1001' }));
    });

    it('skips a template written for another data profile', async () => {
      (getOrderById as jest.Mock).mockResolvedValue(order);
      (loadTemplate as jest.Mock).mockImplementation(async (key: string) => ({
        status: 'found',
        template: { ...(TEMPLATES[key] as object), notification: 'customer-event' },
      }));
      useRules(['r', rule({})]);
      await post(baseMessage());
      expect(emailSend).not.toHaveBeenCalled();
      const outcome = (logger.info as jest.Mock).mock.calls.find(([m, c]) => m === 'Notification outcome' && c.channel === 'email');
      expect(outcome?.[1]).toMatchObject({ reason: 'template-not-for-message' });
    });

    it('matches a state transition by the keys of the two states', async () => {
      (loadTemplate as jest.Mock).mockImplementation(async (key: string) => ({
        status: 'found',
        template: { ...(TEMPLATES[key] as object), notification: 'order-state-change' },
      }));
      (getOrderById as jest.Mock).mockResolvedValue(order);
      (getStateById as jest.Mock).mockImplementation(async (id: string) => ({ key: id === 's1' ? 'picking' : 'shipped', name: {} }));
      const transition = {
        kind: 'group',
        id: 'root',
        combinator: 'and',
        conditions: [
          { kind: 'comparison', id: 'a', field: 'change.from', operator: 'equals', value: 'picking' },
          { kind: 'comparison', id: 'b', field: 'change.to', operator: 'equals', value: 'shipped' },
        ],
      };
      useRules(['t', rule({ trigger: { resourceTypeId: 'order', messageTypes: ['OrderStateTransition'] }, condition: transition })]);
      const message = baseMessage({ type: 'OrderStateTransition', state: { typeId: 'state', id: 's2' }, oldState: { typeId: 'state', id: 's1' } });
      await post(message);
      expect(emailSend).toHaveBeenCalledTimes(1);
    });

    it('acknowledges a message type outside the catalog with 200', async () => {
      useRules();
      const response = await post(baseMessage({ type: 'ProductPublished', resource: { typeId: 'product', id: 'p-1' } }));
      expect(response.status).toBe(200);
    });

    it('does not consult mappings in rules mode', async () => {
      useRules();
      await post(baseMessage());
      expect(loadMappings).not.toHaveBeenCalled();
    });
  });
});

describe('routes', () => {
  it('answers the health check', async () => {
    const response = await request(app).get('/notificationSender/health');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });

  it('answers unknown paths with a generic 404', async () => {
    const response = await request(app).post('/does-not-exist');
    expect(response.status).toBe(404);
    expect(response.body).toEqual({ message: 'Path not found.' });
  });

});
