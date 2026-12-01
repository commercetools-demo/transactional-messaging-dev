import { decideAck, dispatchNotification, type DispatchDependencies } from '../../src/notifications/dispatch';
import type { NotificationContext } from '../../src/notifications/context';
import { DeliveryError } from '../../src/providers/types';
import type { NotificationMapping } from '../../src/mappings/notification-mapping';
import type { NotificationTemplate } from '../../src/templates/notification-template';
import type { TemplateLookup } from '../../src/templates/template-store';
import { SMS_MAX_LENGTH } from '../../src/sms/render-sms';

jest.mock('../../src/utils/logger.utils', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const mapping = (channel: 'email' | 'sms', enabled = true): NotificationMapping => ({
  schemaVersion: 3,
  notification: 'order-confirmation',
  channel,
  enabled,
  templateKey: `${channel}-template`,
});

const emailTemplate: NotificationTemplate = {
  schemaVersion: 1,
  channel: 'email',
  name: 'Order confirmation',
  notification: 'order-confirmation',
  subject: 'Order {{orderNumber}} for {{customerFirstName}}',
  mjml: '<mjml></mjml>',
  html: '<p>{{messages.welcome}} {{customerFirstName}} &amp; {{note}}</p>',
};
let smsText = 'Hi {{customerFirstName}}, order {{orderNumber}}.';
const smsTemplate = (): NotificationTemplate => ({
  schemaVersion: 1,
  channel: 'sms',
  name: 'Order SMS',
  notification: 'order-confirmation',
  text: smsText,
});

const context = (overrides: Partial<NotificationContext> = {}): NotificationContext => ({
  notification: 'order-confirmation',
  locale: 'en-US',
  templateData: { customerFirstName: 'Jane', orderNumber: '1001', note: '<b>gift</b>' },
  recipients: { email: 'jane@example.com', phone: '+491761234567' },
  ...overrides,
});

const emailSend = jest.fn();
const smsSend = jest.fn();
const loadTemplate = jest.fn<Promise<TemplateLookup>, [string]>();

const deps = (overrides: Partial<DispatchDependencies> = {}): DispatchDependencies => ({
  mappings: new Map([
    ['order-confirmation-email', mapping('email')],
    ['order-confirmation-sms', mapping('sms')],
  ]),
  loadTemplate,
  providers: { email: { send: emailSend }, sms: { send: smsSend } },
  channels: {
    defaultLocale: 'en-US',
    email: { provider: 'sendgrid', apiKey: 'SG.x', from: 'shop@example.com', dataResidency: 'global' },
    sms: { accountSid: 'AC', apiKeySid: 'SK', apiKeySecret: 's', fromNumber: '+15551234567' },
  },
  messageId: 'msg-1',
  resourceId: 'order-1',
  ...overrides,
});

describe('dispatchNotification', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    smsText = 'Hi {{customerFirstName}}, order {{orderNumber}}.';
    emailSend.mockResolvedValue(undefined);
    smsSend.mockResolvedValue({ sid: 'SM1' });
    loadTemplate.mockImplementation(async (key) =>
      key === 'email-template'
        ? { status: 'found', template: emailTemplate }
        : { status: 'found', template: smsTemplate() }
    );
  });

  it('renders and sends one email and one SMS when both mappings are enabled', async () => {
    const outcomes = await dispatchNotification(context(), deps({ messages: { welcome: 'Welcome' } }));

    expect(loadTemplate).toHaveBeenCalledWith('email-template');
    expect(emailSend).toHaveBeenCalledWith(
      expect.objectContaining({
        to: ['jane@example.com'],
        subject: 'Order 1001 for Jane',
        // Values are HTML-escaped in the body.
        html: '<p>Welcome Jane &amp; &lt;b&gt;gift&lt;/b&gt;</p>',
      })
    );
    expect(smsSend).toHaveBeenCalledWith(expect.objectContaining({ to: '+491761234567', body: 'Hi Jane, order 1001.' }));
    expect(outcomes).toEqual([
      { channel: 'email', status: 'sent' },
      { channel: 'sms', status: 'sent', providerId: 'SM1' },
    ]);
    expect(decideAck(outcomes)).toBe(204);
  });

  it('sends the SMS only when the SMS mapping is the only one', async () => {
    const outcomes = await dispatchNotification(
      context(),
      deps({ mappings: new Map([['order-confirmation-sms', mapping('sms')]]) })
    );
    expect(emailSend).not.toHaveBeenCalled();
    expect(outcomes[0]).toEqual({ channel: 'email', status: 'skipped', reason: 'no-template' });
    expect(outcomes[1]).toMatchObject({ channel: 'sms', status: 'sent' });
  });

  it('skips the SMS when its mapping is disabled and sends the email', async () => {
    const outcomes = await dispatchNotification(
      context(),
      deps({ mappings: new Map([['order-confirmation-email', mapping('email')], ['order-confirmation-sms', mapping('sms', false)]]) })
    );
    expect(smsSend).not.toHaveBeenCalled();
    expect(outcomes[1]).toEqual({ channel: 'sms', status: 'skipped', reason: 'disabled' });
  });

  it('reports a mapping from an earlier version, which pointed to a SendGrid template', async () => {
    const outcomes = await dispatchNotification(
      context(),
      deps({ mappings: new Map(), outdatedMappings: new Set(['order-confirmation-email']) })
    );
    expect(outcomes[0]).toEqual({ channel: 'email', status: 'skipped', reason: 'mapping-outdated' });
    expect(outcomes[1]).toEqual({ channel: 'sms', status: 'skipped', reason: 'no-template' });
  });

  it('skips a channel whose template was deleted or is not a template for that channel', async () => {
    loadTemplate.mockImplementation(async (key) =>
      key === 'email-template' ? { status: 'missing' } : { status: 'found', template: emailTemplate }
    );
    const outcomes = await dispatchNotification(context(), deps());
    expect(outcomes).toEqual([
      { channel: 'email', status: 'skipped', reason: 'template-missing' },
      { channel: 'sms', status: 'skipped', reason: 'template-invalid' },
    ]);
    expect(emailSend).not.toHaveBeenCalled();
    expect(smsSend).not.toHaveBeenCalled();
  });

  it('a transient failure to read a template is a transient failure of that channel only', async () => {
    loadTemplate.mockImplementation(async (key) => {
      if (key === 'sms-template') throw Object.assign(new Error('unavailable'), { statusCode: 503 });
      return { status: 'found', template: emailTemplate };
    });
    const outcomes = await dispatchNotification(context(), deps());
    expect(outcomes[0]).toMatchObject({ channel: 'email', status: 'sent' });
    expect(outcomes[1]).toEqual({ channel: 'sms', status: 'failed', kind: 'transient', reason: 'unexpected-error' });
    expect(decideAck(outcomes)).toBe(204);
  });

  it('email sent + SMS transient failure → 204 and the SMS is not retried', async () => {
    smsSend.mockRejectedValue(new DeliveryError('Twilio responded 503', 'transient', 'twilio', 20429));
    const outcomes = await dispatchNotification(context(), deps());
    expect(outcomes[0]).toEqual({ channel: 'email', status: 'sent' });
    expect(outcomes[1]).toEqual({ channel: 'sms', status: 'failed', kind: 'transient', reason: 'Twilio responded 503' });
    expect(decideAck(outcomes)).toBe(204);
  });

  it('both transient → 503 so the broker redelivers', async () => {
    emailSend.mockRejectedValue(new DeliveryError('Resend responded 429', 'transient', 'resend', 429));
    smsSend.mockRejectedValue(new DeliveryError('Twilio responded 500', 'transient', 'twilio', undefined));
    const outcomes = await dispatchNotification(context(), deps());
    expect(decideAck(outcomes)).toBe(503);
  });

  it('email permanent + SMS skipped → 204', async () => {
    emailSend.mockRejectedValue(new DeliveryError('SendGrid responded 400', 'permanent', 'sendgrid', 400));
    const outcomes = await dispatchNotification(context({ recipients: { email: 'jane@example.com' } }), deps());
    expect(outcomes[0]).toMatchObject({ status: 'failed', kind: 'permanent' });
    expect(outcomes[1]).toEqual({ channel: 'sms', status: 'skipped', reason: 'no-recipient' });
    expect(decideAck(outcomes)).toBe(204);
  });

  it('an unknown error with no status is transient and does not stop the other channel', async () => {
    emailSend.mockRejectedValue(new Error('socket hang up'));
    const outcomes = await dispatchNotification(context(), deps());
    expect(outcomes[0]).toEqual({ channel: 'email', status: 'failed', kind: 'transient', reason: 'unexpected-error' });
    expect(outcomes[1]).toMatchObject({ channel: 'sms', status: 'sent' });
  });

  it('skips the SMS without consent when a consent field is configured, without reading the template', async () => {
    const outcomes = await dispatchNotification(
      context(),
      deps({ channels: { ...deps().channels, sms: { ...deps().channels.sms!, consentCustomField: 'smsConsent' } } })
    );
    expect(smsSend).not.toHaveBeenCalled();
    expect(loadTemplate).not.toHaveBeenCalledWith('sms-template');
    expect(outcomes[1]).toEqual({ channel: 'sms', status: 'skipped', reason: 'no-consent' });
  });

  it('renders messages.* in the SMS text', async () => {
    smsText = '{{messages.welcome}} {{customerFirstName}}';
    await dispatchNotification(context(), deps({ messages: { welcome: 'Hallo' } }));
    expect(smsSend.mock.calls[0][0].body).toBe('Hallo Jane');
  });

  it('marks a template that fails to render as a permanent failure of that channel only', async () => {
    smsText = '{{#if x}}';
    const outcomes = await dispatchNotification(context(), deps());
    expect(outcomes[0]).toMatchObject({ channel: 'email', status: 'sent' });
    expect(outcomes[1]).toEqual({ channel: 'sms', status: 'failed', kind: 'permanent', reason: 'template-render-failed' });
    expect(smsSend).not.toHaveBeenCalled();
  });

  it('truncates a long SMS body at the Twilio limit', async () => {
    smsText = 'x'.repeat(SMS_MAX_LENGTH + 500);
    await dispatchNotification(context(), deps());
    expect(smsSend.mock.calls[0][0].body).toHaveLength(SMS_MAX_LENGTH);
  });
});

describe('decideAck', () => {
  it('acknowledges when nothing needed sending', () => {
    expect(decideAck([{ channel: 'email', status: 'skipped', reason: 'no-template' }])).toBe(204);
  });
});
