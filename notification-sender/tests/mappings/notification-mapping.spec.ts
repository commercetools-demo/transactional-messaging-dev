import { isOutdatedMapping, mappingKey, parseNotificationMapping } from '../../src/mappings/notification-mapping';

const KEY = '7b0c2f6e-2d8a-4c1e-9f3b-5a6d7e8f9a0b';
const emailValue = {
  schemaVersion: 3,
  notification: 'order-confirmation',
  channel: 'email',
  enabled: true,
  templateKey: KEY,
};
const smsValue = { ...emailValue, channel: 'sms' };
const sendGridMapping = {
  schemaVersion: 2,
  notification: 'order-confirmation',
  channel: 'email',
  enabled: true,
  templateId: 'd-0123456789abcdef0123456789abcdef',
};

describe('parseNotificationMapping', () => {
  it('accepts valid email and SMS mappings', () => {
    expect(parseNotificationMapping(emailValue)).toEqual(emailValue);
    expect(parseNotificationMapping(smsValue)).toMatchObject({ channel: 'sms', templateKey: KEY });
  });

  it('rejects mappings from earlier versions, which pointed to SendGrid templates, and reports them as outdated', () => {
    expect(parseNotificationMapping(sendGridMapping)).toBeUndefined();
    expect(isOutdatedMapping(sendGridMapping)).toBe(true);
    expect(
      isOutdatedMapping({ schemaVersion: 1, notification: 'order-confirmation', channel: 'email', enabled: true })
    ).toBe(true);
    expect(isOutdatedMapping(emailValue)).toBe(false);
    expect(isOutdatedMapping({ schemaVersion: 2, notification: 'unknown', channel: 'email' })).toBe(false);
  });

  it('rejects other schema versions, unknown notifications and channels', () => {
    expect(parseNotificationMapping({ ...emailValue, schemaVersion: 4 })).toBeUndefined();
    expect(parseNotificationMapping({ ...emailValue, notification: 'unknown' })).toBeUndefined();
    expect(parseNotificationMapping({ ...emailValue, channel: 'push' })).toBeUndefined();
  });

  it('requires a template key that is a valid Custom Object key', () => {
    expect(parseNotificationMapping({ ...emailValue, templateKey: undefined })).toBeUndefined();
    expect(parseNotificationMapping({ ...emailValue, templateKey: 'a' })).toBeUndefined();
    expect(parseNotificationMapping({ ...emailValue, templateKey: 'has space' })).toBeUndefined();
    expect(parseNotificationMapping({ ...emailValue, templateKey: 42 })).toBeUndefined();
  });

  it('requires a boolean enabled flag', () => {
    expect(parseNotificationMapping({ ...emailValue, enabled: 'yes' })).toBeUndefined();
  });

  it('builds the key as notification-channel', () => {
    expect(mappingKey('order-confirmation', 'sms')).toBe('order-confirmation-sms');
  });
});
