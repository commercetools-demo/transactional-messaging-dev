import {
  buildTemplateValue,
  emptyFormValues,
  hasFormErrors,
  mappedTemplateKeys,
  NAME_MAX_LENGTH,
  validateTemplateForm,
  type TemplateFormValues,
} from './template-helpers';
import { parseNotificationTemplate } from '../../shared/templates/notification-template';

const email: TemplateFormValues & { channel: 'email' | 'sms' } = {
  name: 'Order confirmation',
  channel: 'email',
  notification: 'order-confirmation',
  subject: 'Order {{orderNumber}}',
  content: '<mjml></mjml>',
};

describe('validateTemplateForm', () => {
  it('accepts a complete email and SMS', () => {
    expect(hasFormErrors(validateTemplateForm(email))).toBe(false);
    expect(
      hasFormErrors(
        validateTemplateForm({
          ...email,
          channel: 'sms',
          subject: '',
          content: 'Hi {{customerFirstName}}',
        })
      )
    ).toBe(false);
  });

  it('requires name, notification, subject (email) and content', () => {
    const errors = validateTemplateForm(emptyFormValues());
    expect(errors).toMatchObject({
      name: 'required',
      notification: 'required',
      subject: 'required',
      content: 'required',
    });
  });

  it('does not require a subject for SMS', () => {
    expect(
      validateTemplateForm({
        ...email,
        channel: 'sms',
        subject: '',
        content: 'x',
      }).subject
    ).toBeUndefined();
  });

  it('limits the name length', () => {
    expect(
      validateTemplateForm({ ...email, name: 'x'.repeat(NAME_MAX_LENGTH + 1) })
        .name
    ).toBe('nameTooLong');
  });

  it('reports a broken Handlebars subject or SMS text with the parser message', () => {
    const subject = validateTemplateForm({ ...email, subject: '{{#if}}' });
    expect(subject.subject).toBe('invalidTemplate');
    expect(subject.detail).toBeTruthy();
    expect(
      validateTemplateForm({ ...email, channel: 'sms', content: '{{#each}}' })
        .content
    ).toBe('invalidTemplate');
  });

  it('rejects SMS text beyond the Twilio limit', () => {
    expect(
      validateTemplateForm({
        ...email,
        channel: 'sms',
        content: 'x'.repeat(1601),
      }).content
    ).toBe('smsTooLong');
  });
});

describe('parts in validateTemplateForm', () => {
  const part = { ...email, channel: 'part' as const, subject: '' };
  const parts = new Map([['footer', '<mj-section></mj-section>']]);

  it('does not require a subject for a part', () => {
    expect(
      hasFormErrors(
        validateTemplateForm({ ...part, content: '<mj-section/>' }, parts)
      )
    ).toBe(false);
  });

  it('rejects an include of a missing part, for emails and parts', () => {
    const content = '<mj-include path="nope.mjml" />';
    expect(validateTemplateForm({ ...email, content }, parts)).toMatchObject({
      content: 'invalidTemplate',
      detail: 'There is no part "nope".',
    });
    expect(validateTemplateForm({ ...part, content }, parts).content).toBe(
      'invalidTemplate'
    );
    expect(
      validateTemplateForm(
        { ...email, content: '<mj-include path="footer.mjml" />' },
        parts
      ).content
    ).toBeUndefined();
  });

  it('rejects a part that includes itself', () => {
    expect(
      validateTemplateForm(
        { ...part, content: '<mj-include path="self.mjml" />' },
        parts,
        'self'
      ).content
    ).toBe('invalidTemplate');
  });
});

describe('buildTemplateValue', () => {
  it('stores the subject, the MJML and the compiled HTML for email', () => {
    expect(buildTemplateValue({ ...email, name: ' A ' }, '<html/>')).toEqual({
      schemaVersion: 1,
      channel: 'email',
      name: 'A',
      notification: 'order-confirmation',
      subject: 'Order {{orderNumber}}',
      mjml: '<mjml></mjml>',
      html: '<html/>',
    });
  });

  it('stores the text for SMS, and the connector parser accepts both', () => {
    const sms = buildTemplateValue(
      { ...email, channel: 'sms', content: 'Hi' },
      ''
    );
    expect(sms).toEqual({
      schemaVersion: 1,
      channel: 'sms',
      name: 'Order confirmation',
      notification: 'order-confirmation',
      text: 'Hi',
    });
    expect(parseNotificationTemplate(sms)).toEqual(sms);
    expect(
      parseNotificationTemplate(buildTemplateValue(email, '<html/>'))
    ).toBeDefined();
  });
});

describe('mappedTemplateKeys', () => {
  it('collects the template keys of valid mappings and ignores invalid objects', () => {
    const key = 'template-1';
    const keys = mappedTemplateKeys([
      {
        value: {
          schemaVersion: 3,
          notification: 'order-confirmation',
          channel: 'email',
          enabled: true,
          templateKey: key,
        },
      },
      { value: { nonsense: true } },
      { value: undefined },
    ]);
    expect([...keys]).toEqual([key]);
  });
});
