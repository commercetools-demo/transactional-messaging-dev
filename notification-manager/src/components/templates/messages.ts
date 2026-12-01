import { defineMessages } from 'react-intl';

export default defineMessages({
  title: {
    id: 'Templates.title',
    defaultMessage: 'Templates',
    description: 'Title of the templates list',
  },
  subTitle: {
    id: 'Templates.subTitle',
    defaultMessage:
      'Write the emails and SMS that notifications send, and reusable parts. Templates are stored in this Project; choose which one each notification sends under Mappings.',
    description: 'Subtitle of the templates list',
  },
  addButton: {
    id: 'Templates.addButton',
    defaultMessage: 'New template',
    description: 'Button to create a template',
  },
  emptyState: {
    id: 'Templates.emptyState',
    defaultMessage: 'No templates yet. Create one to get started.',
    description: 'Shown when SendGrid has no templates',
  },
  columnName: {
    id: 'Templates.columnName',
    defaultMessage: 'Name',
    description: 'Column header',
  },
  columnType: {
    id: 'Templates.columnType',
    defaultMessage: 'Type',
    description: 'Column header',
  },
  columnNotification: {
    id: 'Templates.columnNotification',
    defaultMessage: 'Notification',
    description: 'Column header',
  },
  columnModified: {
    id: 'Templates.columnModified',
    defaultMessage: 'Last modified',
    description: 'Column header',
  },
  columnActions: {
    id: 'Templates.columnActions',
    defaultMessage: 'Actions',
    description: 'Column header',
  },
  typeEmail: {
    id: 'Templates.typeEmail',
    defaultMessage: 'Email',
    description: 'Template type',
  },
  typeSms: {
    id: 'Templates.typeSms',
    defaultMessage: 'SMS',
    description: 'Template type',
  },
  typePart: {
    id: 'Templates.typePart',
    defaultMessage: 'Part',
    description:
      'Template type: a reusable MJML block included by other templates',
  },
  subjectPartHint: {
    id: 'Templates.subjectPartHint',
    defaultMessage:
      'A part has no subject. The template that includes it does.',
    description: 'Hint under the disabled subject of a part',
  },
  partIncludeHint: {
    id: 'Templates.partIncludeHint',
    defaultMessage: 'Templates include this part with {tag}',
    description: 'Shows the mj-include tag for the part being edited',
  },
  partPlaceholder: {
    id: 'Templates.partPlaceholder',
    defaultMessage: 'Insert a part…',
    description: 'Placeholder of the part picker',
  },
  partPickerEmpty: {
    id: 'Templates.partPickerEmpty',
    defaultMessage: 'No parts for this notification',
    description:
      'Placeholder of the part picker when there is nothing to insert',
  },
  partLabel: {
    id: 'Templates.partLabel',
    defaultMessage: 'Insert a part at the cursor',
    description: 'Accessible label of the part picker',
  },
  partDeleteBody: {
    id: 'Templates.partDeleteBody',
    defaultMessage: 'The part "{name}" will be deleted. This cannot be undone.',
    description: 'Delete dialog text for a part',
  },
  partDeleteBlocked: {
    id: 'Templates.partDeleteBlocked',
    defaultMessage:
      '"{name}" is included by {count, plural, one {# template or part} other {# templates or parts}}. Remove the mj-include from them first.',
    description: 'Shown when a part in use cannot be deleted',
  },
  partSaveSuccess: {
    id: 'Templates.partSaveSuccess',
    defaultMessage:
      'The part was saved. {count, plural, =0 {No template uses it.} one {# template that uses it was updated.} other {# templates that use it were updated.}}',
    description: 'Notification after saving a part',
  },
  partRepublishError: {
    id: 'Templates.partRepublishError',
    defaultMessage:
      'The part was saved, but {count, plural, one {# template that uses it} other {# templates that use it}} could not be updated, so SendGrid still has the old version: {details}',
    description:
      'Notification when templates using a part could not be saved again',
  },
  partSaveError: {
    id: 'Templates.partSaveError',
    defaultMessage: 'The part could not be saved. {message}',
    description: 'Notification',
  },
  templateNotFound: {
    id: 'Templates.templateNotFound',
    defaultMessage: 'This template does not exist.',
    description: 'Shown when a template URL points to nothing',
  },
  partNotFound: {
    id: 'Templates.partNotFound',
    defaultMessage: 'This part does not exist.',
    description: 'Shown when a part URL points to nothing',
  },
  partUsageNotice: {
    id: 'Templates.partUsageNotice',
    defaultMessage:
      '{count, plural, one {# template uses} other {# templates use}} this part. Saving updates {count, plural, one {it} other {them}} in SendGrid too.',
    description: 'Shown above a part that templates include',
  },
  edit: {
    id: 'Templates.edit',
    defaultMessage: 'Edit',
    description: 'Edit button',
  },
  view: {
    id: 'Templates.view',
    defaultMessage: 'View',
    description: 'Button to open a read-only template',
  },
  delete: {
    id: 'Templates.delete',
    defaultMessage: 'Delete',
    description: 'Delete button',
  },
  cancel: {
    id: 'Templates.cancel',
    defaultMessage: 'Cancel',
    description: 'Cancel button',
  },
  save: {
    id: 'Templates.save',
    defaultMessage: 'Save',
    description: 'Save button',
  },
  deleteTitle: {
    id: 'Templates.deleteTitle',
    defaultMessage: 'Delete template',
    description: 'Delete dialog title',
  },
  deleteBody: {
    id: 'Templates.deleteBody',
    defaultMessage: '"{name}" will be deleted. This cannot be undone.',
    description: 'Delete dialog text',
  },
  deleteBlocked: {
    id: 'Templates.deleteBlocked',
    defaultMessage:
      '"{name}" is used by a mapping. Change or remove that mapping first.',
    description: 'Shown when a mapped template cannot be deleted',
  },
  deleteSuccess: {
    id: 'Templates.deleteSuccess',
    defaultMessage: 'The template was deleted.',
    description: 'Notification',
  },
  deleteError: {
    id: 'Templates.deleteError',
    defaultMessage: 'The template could not be deleted. {message}',
    description: 'Notification',
  },
  saveSuccess: {
    id: 'Templates.saveSuccess',
    defaultMessage: 'The template was saved.',
    description: 'Notification',
  },
  saveError: {
    id: 'Templates.saveError',
    defaultMessage: 'The template could not be saved. {message}',
    description: 'Notification',
  },
  readOnlyNotice: {
    id: 'Templates.readOnlyNotice',
    defaultMessage: 'You can view templates but not change them.',
    description: 'Shown to users without the manage permission',
  },
  createTitle: {
    id: 'Templates.createTitle',
    defaultMessage: 'New template',
    description: 'Create page title',
  },
  editTitle: {
    id: 'Templates.editTitle',
    defaultMessage: 'Edit template',
    description: 'Edit page title',
  },
  nameLabel: {
    id: 'Templates.nameLabel',
    defaultMessage: 'Name',
    description: 'Field label',
  },
  typeLabel: {
    id: 'Templates.typeLabel',
    defaultMessage: 'Type',
    description: 'Field label',
  },
  notificationLabel: {
    id: 'Templates.notificationLabel',
    defaultMessage: 'Notification',
    description: 'Field label',
  },
  notificationHint: {
    id: 'Templates.notificationHint',
    defaultMessage:
      'Sets the variables, the sample data and the starting text. Changing it replaces the text only while you have not edited it.',
    description: 'Field hint',
  },
  subjectLabel: {
    id: 'Templates.subjectLabel',
    defaultMessage: 'Subject',
    description: 'Field label',
  },
  editorLabelEmail: {
    id: 'Templates.editorLabelEmail',
    defaultMessage: 'MJML',
    description: 'Editor heading for email templates',
  },
  editorLabelSms: {
    id: 'Templates.editorLabelSms',
    defaultMessage: 'Message text',
    description: 'Editor heading for SMS templates',
  },
  previewLabel: {
    id: 'Templates.previewLabel',
    defaultMessage: 'Preview',
    description: 'Preview heading',
  },
  previewSubject: {
    id: 'Templates.previewSubject',
    defaultMessage: 'Subject: {subject}',
    description: 'Rendered subject line above the preview',
  },
  previewLoading: {
    id: 'Templates.previewLoading',
    defaultMessage: 'Preparing the preview…',
    description: 'Shown while the MJML compiler loads',
  },
  previewNeedsNotification: {
    id: 'Templates.previewNeedsNotification',
    defaultMessage: 'Select a notification to see a preview with sample data.',
    description: 'Shown until a notification is selected',
  },
  variablePlaceholder: {
    id: 'Templates.variablePlaceholder',
    defaultMessage: 'Insert a variable…',
    description: 'Placeholder of the variable picker',
  },
  variableLabel: {
    id: 'Templates.variableLabel',
    defaultMessage: 'Insert a variable at the cursor',
    description: 'Accessible label of the variable picker',
  },
  payloadTitle: {
    id: 'Templates.payloadTitle',
    defaultMessage: 'Sample message',
    description: 'Heading of the sample payload',
  },
  payloadHint: {
    id: 'Templates.payloadHint',
    defaultMessage:
      'The commercetools message the connector receives for this notification. The preview uses the order, customer and tokens fetched with it.',
    description: 'Explains the sample payload',
  },
  smsCount: {
    id: 'Templates.smsCount',
    defaultMessage:
      '{count}/{max} characters · {segments, plural, one {# segment} other {# segments}} · {encoding}',
    description: 'SMS length status',
  },
  errorRequired: {
    id: 'Templates.errorRequired',
    defaultMessage: 'This field is required.',
    description: 'Validation message',
  },
  errorName: {
    id: 'Templates.errorName',
    defaultMessage: 'Use at most {max} characters.',
    description: 'Validation message',
  },
  errorTemplate: {
    id: 'Templates.errorTemplate',
    defaultMessage: 'The template cannot be rendered: {detail}',
    description: 'Validation message for a broken template',
  },
  errorSmsTooLong: {
    id: 'Templates.errorSmsTooLong',
    defaultMessage: 'The text is longer than {max} characters.',
    description: 'Validation message',
  },
});
