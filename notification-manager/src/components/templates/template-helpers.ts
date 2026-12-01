import type { Channel, NotificationKey } from '../../shared/notifications/keys';
import {
  SMS_MAX_LENGTH,
  validateSmsTemplate,
} from '../../shared/sms/render-sms';
import type { NotificationTemplate } from '../../shared/templates/notification-template';
import { parseNotificationMapping } from '../../shared/mappings/notification-mapping';
import { renderHandlebars } from '../../templates/preview';
import { resolveIncludes } from '../../templates/parts';

/** Long enough for a descriptive name, short enough for the lists that show it. */
export const NAME_MAX_LENGTH = 100;

/**
 * What the form edits: a sendable template (a channel) or a part. Parts are Merchant Center only, so 'part'
 * stays out of the shared Channel type the sender uses.
 */
export type TemplateKind = Channel | 'part';

export type TemplateFormValues = {
  name: string;
  channel: TemplateKind;
  notification: NotificationKey | '';
  subject: string;
  /** MJML for email and parts, plain text for SMS. Parts leave the subject empty. */
  content: string;
};

export type TemplateErrorCode =
  | 'required'
  | 'nameTooLong'
  | 'invalidTemplate'
  | 'smsTooLong';

export type TemplateFormErrors = {
  name?: TemplateErrorCode;
  notification?: TemplateErrorCode;
  subject?: TemplateErrorCode;
  content?: TemplateErrorCode;
  /** Parser message shown with invalidTemplate. */
  detail?: string;
};

export const emptyFormValues = (): TemplateFormValues => ({
  name: '',
  channel: 'email',
  notification: '',
  subject: '',
  content: '',
});

/**
 * `parts` maps each part key to its MJML. When given, the includes of an email or a part are checked, so a
 * template that names a missing part cannot be saved.
 */
export const validateTemplateForm = (
  values: TemplateFormValues,
  parts?: ReadonlyMap<string, string>,
  root?: string
): TemplateFormErrors => {
  const errors: TemplateFormErrors = {};
  const name = values.name.trim();
  if (!name) errors.name = 'required';
  else if (name.length > NAME_MAX_LENGTH) errors.name = 'nameTooLong';
  if (!values.notification) errors.notification = 'required';

  if (values.channel === 'email') {
    if (!values.subject.trim()) errors.subject = 'required';
    else {
      const problem = renderHandlebars(values.subject, {}).errors[0];
      if (problem) {
        errors.subject = 'invalidTemplate';
        errors.detail = problem;
      }
    }
  }

  if (!values.content.trim()) {
    errors.content = 'required';
  } else if (values.channel === 'sms') {
    const problem = validateSmsTemplate(values.content);
    if (problem) {
      errors.content = 'invalidTemplate';
      errors.detail = problem;
    } else if (values.content.length > SMS_MAX_LENGTH) {
      errors.content = 'smsTooLong';
    }
  } else if (parts) {
    const problem = resolveIncludes(values.content, parts, root).errors[0];
    if (problem) {
      errors.content = 'invalidTemplate';
      errors.detail = problem;
    }
  }
  return errors;
};

export const hasFormErrors = (errors: TemplateFormErrors): boolean =>
  Boolean(
    errors.name || errors.notification || errors.subject || errors.content
  );

/**
 * The Custom Object value of a template. `html` is the compiled MJML, with every part copied in; it is
 * what the connector sends. The MJML is kept so the template can be edited again.
 */
export const buildTemplateValue = (
  values: TemplateFormValues & { channel: Channel },
  html: string
): NotificationTemplate => {
  if (!values.notification) throw new Error('A notification must be selected.');
  const base = {
    schemaVersion: 1 as const,
    name: values.name.trim(),
    notification: values.notification,
  };
  return values.channel === 'email'
    ? {
        ...base,
        channel: 'email',
        subject: values.subject.trim(),
        mjml: values.content,
        html,
      }
    : { ...base, channel: 'sms', text: values.content };
};

/** Keys of the templates that mappings point to, so a template in use cannot be deleted. */
export const mappedTemplateKeys = (
  objects: ReadonlyArray<{ value?: unknown }>
): Set<string> => {
  const ids = new Set<string>();
  for (const object of objects) {
    const mapping = parseNotificationMapping(object.value);
    const key = mapping?.templateKey;
    if (key) ids.add(key);
  }
  return ids;
};
