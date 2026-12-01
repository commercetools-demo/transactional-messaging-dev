import { parseNotificationTemplate } from '../../src/templates/notification-template';
import { renderEmailHtml, renderSubject, templateDataOf, validateHandlebars } from '../../src/notifications/render-email';

const email = {
  schemaVersion: 1,
  channel: 'email',
  name: 'Order confirmation',
  notification: 'order-confirmation',
  subject: 'Order {{orderNumber}}',
  mjml: '<mjml></mjml>',
  html: '<p>Hi</p>',
};
const sms = { schemaVersion: 1, channel: 'sms', name: 'Order SMS', notification: 'order-confirmation', text: 'Hi' };

describe('parseNotificationTemplate', () => {
  it('accepts email and SMS templates', () => {
    expect(parseNotificationTemplate(email)).toEqual(email);
    expect(parseNotificationTemplate(sms)).toEqual(sms);
  });

  it('rejects incomplete or unknown templates', () => {
    expect(parseNotificationTemplate({ ...email, html: undefined })).toBeUndefined();
    expect(parseNotificationTemplate({ ...sms, text: 1 })).toBeUndefined();
    expect(parseNotificationTemplate({ ...email, channel: 'push' })).toBeUndefined();
    expect(parseNotificationTemplate({ ...email, notification: 'unknown' })).toBeUndefined();
    expect(parseNotificationTemplate({ ...email, schemaVersion: 2 })).toBeUndefined();
    expect(parseNotificationTemplate(null)).toBeUndefined();
  });
});

describe('email rendering', () => {
  const data = templateDataOf({ name: 'Jane & <Co>' }, { hello: 'Hallo' });

  it('puts the localized texts under messages', () => {
    expect(data).toEqual({ messages: { hello: 'Hallo' }, name: 'Jane & <Co>' });
    expect(templateDataOf({ a: 1 })).toEqual({ a: 1 });
  });

  it('renders the subject as plain text on one line', () => {
    expect(renderSubject('{{messages.hello}}\n  {{name}}', data)).toBe('Hallo Jane & <Co>');
  });

  it('escapes values in the body, except in triple braces', () => {
    expect(renderEmailHtml('<p>{{name}}|{{{name}}}|{{missing}}</p>', data)).toBe(
      '<p>Jane &amp; &lt;Co&gt;|Jane & <Co>|</p>'
    );
  });

  it('reports a template that does not compile', () => {
    expect(validateHandlebars('{{#if}}')).toBeTruthy();
    expect(validateHandlebars('{{name}}')).toBeUndefined();
  });
});
