import { defineMessages } from 'react-intl';

export default defineMessages({
  title: {
    id: 'Rules.title',
    defaultMessage: 'Rules',
    description: 'Title of the rules list',
  },
  subTitle: {
    id: 'Rules.subTitle',
    defaultMessage:
      'Decide which messages send which template, and under which conditions.',
    description: 'Subtitle of the rules list',
  },
  addButton: {
    id: 'Rules.addButton',
    defaultMessage: 'Add rule',
    description: 'Button to create a rule',
  },
  emptyState: {
    id: 'Rules.emptyState',
    defaultMessage:
      'No rules yet. Add a rule to send a template when a message arrives, or convert your mappings.',
    description: 'Shown when no rule exists',
  },
  bannerMappingsNoRules: {
    id: 'Rules.bannerMappingsNoRules',
    defaultMessage:
      'The connector sends according to Mappings. Convert them to rules to add conditions.',
    description: 'Mode banner, mappings mode without rules',
  },
  bannerMappingsWithRules: {
    id: 'Rules.bannerMappingsWithRules',
    defaultMessage:
      'These rules are not active yet. The connector still uses Mappings.',
    description: 'Mode banner, mappings mode with rules',
  },
  bannerRules: {
    id: 'Rules.bannerRules',
    defaultMessage: 'Rules decide what is sent.',
    description: 'Mode banner, rules mode',
  },
  convert: {
    id: 'Rules.convert',
    defaultMessage: 'Convert mappings to rules',
    description: 'Button',
  },
  activate: {
    id: 'Rules.activate',
    defaultMessage: 'Activate rules',
    description: 'Button',
  },
  switchBack: {
    id: 'Rules.switchBack',
    defaultMessage: 'Switch back to mappings',
    description: 'Button',
  },
  convertTitle: {
    id: 'Rules.convertTitle',
    defaultMessage: 'Convert mappings to rules',
    description: 'Dialog title',
  },
  convertBody: {
    id: 'Rules.convertBody',
    defaultMessage:
      'This creates {count, plural, one {# rule} other {# rules}} from your mappings and makes rules decide what is sent. Mappings are kept, so you can switch back.',
    description: 'Dialog body',
  },
  convertNothing: {
    id: 'Rules.convertNothing',
    defaultMessage: 'There are no mappings to convert.',
    description: 'Dialog body when there are no mappings',
  },
  convertDone: {
    id: 'Rules.convertDone',
    defaultMessage:
      '{count, plural, one {# rule} other {# rules}} created. Rules now decide what is sent.',
    description: 'Notification',
  },
  convertFailed: {
    id: 'Rules.convertFailed',
    defaultMessage:
      'Converting stopped after {count, plural, one {# rule} other {# rules}} were saved. Mappings are still used. {message}',
    description: 'Notification',
  },
  activateTitle: {
    id: 'Rules.activateTitle',
    defaultMessage: 'Activate rules',
    description: 'Dialog title',
  },
  activateBody: {
    id: 'Rules.activateBody',
    defaultMessage:
      'From now on, mappings are ignored. Only rules decide what is sent. Rules that are enabled: {count}.',
    description: 'Dialog body',
  },
  switchBackTitle: {
    id: 'Rules.switchBackTitle',
    defaultMessage: 'Switch back to mappings',
    description: 'Dialog title',
  },
  switchBackBody: {
    id: 'Rules.switchBackBody',
    defaultMessage:
      'Mappings decide what is sent again. Your rules stay stored.',
    description: 'Dialog body',
  },
  modeSaved: {
    id: 'Rules.modeSaved',
    defaultMessage: 'Routing mode saved.',
    description: 'Notification',
  },
  confirm: {
    id: 'Rules.confirm',
    defaultMessage: 'Confirm',
    description: 'Button',
  },
  cancel: {
    id: 'Rules.cancel',
    defaultMessage: 'Cancel',
    description: 'Button',
  },
  columnPriority: {
    id: 'Rules.columnPriority',
    defaultMessage: 'Priority',
    description: 'Column header',
  },
  columnName: {
    id: 'Rules.columnName',
    defaultMessage: 'Name',
    description: 'Column header',
  },
  columnWhen: {
    id: 'Rules.columnWhen',
    defaultMessage: 'When',
    description: 'Column header',
  },
  columnIf: {
    id: 'Rules.columnIf',
    defaultMessage: 'If',
    description: 'Column header',
  },
  columnThen: {
    id: 'Rules.columnThen',
    defaultMessage: 'Then',
    description: 'Column header',
  },
  columnEnabled: {
    id: 'Rules.columnEnabled',
    defaultMessage: 'Enabled',
    description: 'Column header',
  },
  columnStatus: {
    id: 'Rules.columnStatus',
    defaultMessage: 'Status',
    description: 'Column header',
  },
  columnActions: {
    id: 'Rules.columnActions',
    defaultMessage: 'Actions',
    description: 'Column header',
  },
  edit: { id: 'Rules.edit', defaultMessage: 'Edit', description: 'Button' },
  view: { id: 'Rules.view', defaultMessage: 'View', description: 'Button' },
  duplicate: {
    id: 'Rules.duplicate',
    defaultMessage: 'Duplicate',
    description: 'Button',
  },
  delete: {
    id: 'Rules.delete',
    defaultMessage: 'Delete',
    description: 'Button',
  },
  moveUp: {
    id: 'Rules.moveUp',
    defaultMessage: 'Move up',
    description: 'Button',
  },
  moveDown: {
    id: 'Rules.moveDown',
    defaultMessage: 'Move down',
    description: 'Button',
  },
  deleteTitle: {
    id: 'Rules.deleteTitle',
    defaultMessage: 'Delete rule',
    description: 'Dialog title',
  },
  deleteBody: {
    id: 'Rules.deleteBody',
    defaultMessage: 'Delete the rule "{name}"? This cannot be undone.',
    description: 'Dialog body',
  },
  invalidRule: {
    id: 'Rules.invalidRule',
    defaultMessage: 'Invalid rule: {errors}',
    description: 'Shown for a stored rule that does not parse',
  },
  statusOk: {
    id: 'Rules.statusOk',
    defaultMessage: 'OK',
    description: 'Status',
  },
  statusInvalid: {
    id: 'Rules.statusInvalid',
    defaultMessage: 'Invalid',
    description: 'Status',
  },
  statusNotListening: {
    id: 'Rules.statusNotListening',
    defaultMessage: 'Not listening',
    description: 'Status',
  },
  statusTemplateMissing: {
    id: 'Rules.statusTemplateMissing',
    defaultMessage: 'Template missing',
    description: 'Status',
  },
  statusTemplateDoesNotFit: {
    id: 'Rules.statusTemplateDoesNotFit',
    defaultMessage: 'Template does not fit',
    description: 'Status',
  },
  hintNotListening: {
    id: 'Rules.hintNotListening',
    defaultMessage:
      'A message type of this rule is not in the Listening settings, so the connector never receives it.',
    description: 'Tooltip',
  },
  hintTemplateMissing: {
    id: 'Rules.hintTemplateMissing',
    defaultMessage: 'An action uses a template that does not exist.',
    description: 'Tooltip',
  },
  hintTemplateDoesNotFit: {
    id: 'Rules.hintTemplateDoesNotFit',
    defaultMessage:
      'An action uses a template written for another notification than the trigger sends.',
    description: 'Tooltip',
  },
  channelEmail: {
    id: 'Rules.channelEmail',
    defaultMessage: 'Email',
    description: 'Channel',
  },
  channelSms: {
    id: 'Rules.channelSms',
    defaultMessage: 'SMS',
    description: 'Channel',
  },
  saveError: {
    id: 'Rules.saveError',
    defaultMessage: 'Could not save: {message}',
    description: 'Notification',
  },
  conflict: {
    id: 'Rules.conflict',
    defaultMessage:
      'Someone else changed this rule. Reload to see their changes.',
    description: 'Notification',
  },
  saved: {
    id: 'Rules.saved',
    defaultMessage: 'Rule saved.',
    description: 'Notification',
  },
  deleted: {
    id: 'Rules.deleted',
    defaultMessage: 'Rule deleted.',
    description: 'Notification',
  },
  readOnlyNotice: {
    id: 'Rules.readOnlyNotice',
    defaultMessage: 'You can view rules but not change them.',
    description: 'Notice for users without the Manage permission',
  },

  editorTitleNew: {
    id: 'Rules.editorTitleNew',
    defaultMessage: 'New rule',
    description: 'Modal title',
  },
  editorTitleEdit: {
    id: 'Rules.editorTitleEdit',
    defaultMessage: 'Edit rule',
    description: 'Modal title',
  },
  notFound: {
    id: 'Rules.notFound',
    defaultMessage: 'This rule does not exist.',
    description: 'Shown for an unknown rule id',
  },
  nameLabel: {
    id: 'Rules.nameLabel',
    defaultMessage: 'Name',
    description: 'Field label',
  },
  descriptionLabel: {
    id: 'Rules.descriptionLabel',
    defaultMessage: 'Description',
    description: 'Field label',
  },
  enabledLabel: {
    id: 'Rules.enabledLabel',
    defaultMessage: 'Enabled',
    description: 'Field label',
  },
  priorityLabel: {
    id: 'Rules.priorityLabel',
    defaultMessage: 'Priority',
    description: 'Field label',
  },
  priorityHint: {
    id: 'Rules.priorityHint',
    defaultMessage:
      'Lower numbers are checked first. For each channel, the first matching rule wins.',
    description: 'Help text',
  },
  whenTitle: {
    id: 'Rules.whenTitle',
    defaultMessage: 'When',
    description: 'Section title',
  },
  resourceLabel: {
    id: 'Rules.resourceLabel',
    defaultMessage: 'Resource',
    description: 'Field label',
  },
  resourceOrder: {
    id: 'Rules.resourceOrder',
    defaultMessage: 'Order',
    description: 'Resource',
  },
  resourceCustomer: {
    id: 'Rules.resourceCustomer',
    defaultMessage: 'Customer',
    description: 'Resource',
  },
  resourceToken: {
    id: 'Rules.resourceToken',
    defaultMessage: 'Password reset token',
    description: 'Resource',
  },
  messageTypesLabel: {
    id: 'Rules.messageTypesLabel',
    defaultMessage: 'Message types',
    description: 'Field label',
  },
  notListeningWarning: {
    id: 'Rules.notListeningWarning',
    defaultMessage:
      'The connector is not listening to: {types}. The rule never runs for them.',
    description: 'Warning',
  },
  alsoListen: {
    id: 'Rules.alsoListen',
    defaultMessage: 'Also start listening to these message types',
    description: 'Checkbox',
  },
  ifTitle: {
    id: 'Rules.ifTitle',
    defaultMessage: 'If',
    description: 'Section title',
  },
  ifHelp: {
    id: 'Rules.ifHelp',
    defaultMessage:
      'A condition on a value the message does not have is false, except "is not", "is not one of" and "is not set". No conditions means always.',
    description: 'Help text',
  },
  thenTitle: {
    id: 'Rules.thenTitle',
    defaultMessage: 'Then send',
    description: 'Section title',
  },
  templateFor: {
    id: 'Rules.templateFor',
    defaultMessage: '{channel} template',
    description: 'Field label',
  },
  hiddenTemplates: {
    id: 'Rules.hiddenTemplates',
    defaultMessage:
      '{count, plural, one {# template is} other {# templates are}} for another notification and hidden.',
    description: 'Help text',
  },
  noTemplates: {
    id: 'Rules.noTemplates',
    defaultMessage: 'No template fits this trigger.',
    description: 'Help text',
  },
  save: { id: 'Rules.save', defaultMessage: 'Save', description: 'Button' },
  close: { id: 'Rules.close', defaultMessage: 'Close', description: 'Button' },
  problemsTitle: {
    id: 'Rules.problemsTitle',
    defaultMessage: 'This rule cannot be saved yet:',
    description: 'Alert title',
  },
  mappingsModeNote: {
    id: 'Rules.mappingsModeNote',
    defaultMessage:
      'The connector is in mappings mode, so this rule is not active yet.',
    description: 'Notice in the editor',
  },

  testTitle: {
    id: 'Rules.testTitle',
    defaultMessage: 'Test',
    description: 'Section title',
  },
  testIntro: {
    id: 'Rules.testIntro',
    defaultMessage:
      'Describe a message and see what the connector would send. Nothing is sent or saved.',
    description: 'Help text',
  },
  testMessageType: {
    id: 'Rules.testMessageType',
    defaultMessage: 'Message type',
    description: 'Field label',
  },
  testHasEmail: {
    id: 'Rules.testHasEmail',
    defaultMessage: 'Recipient has an email address',
    description: 'Checkbox',
  },
  testHasPhone: {
    id: 'Rules.testHasPhone',
    defaultMessage: 'Recipient has a valid mobile number',
    description: 'Checkbox',
  },
  testConsent: {
    id: 'Rules.testConsent',
    defaultMessage: 'Customer has given SMS consent',
    description: 'Checkbox',
  },
  testFrom: {
    id: 'Rules.testFrom',
    defaultMessage: 'Previous value',
    description: 'Field label',
  },
  testTo: {
    id: 'Rules.testTo',
    defaultMessage: 'New value',
    description: 'Field label',
  },
  testResultEmail: {
    id: 'Rules.testResultEmail',
    defaultMessage: 'Email: template "{template}" (rule "{rule}")',
    description: 'Test result',
  },
  testResultSms: {
    id: 'Rules.testResultSms',
    defaultMessage: 'SMS: template "{template}" (rule "{rule}")',
    description: 'Test result',
  },
  testNothingEmail: {
    id: 'Rules.testNothingEmail',
    defaultMessage: 'Email: nothing (no rule matched)',
    description: 'Test result',
  },
  testNothingSms: {
    id: 'Rules.testNothingSms',
    defaultMessage: 'SMS: nothing (no rule matched)',
    description: 'Test result',
  },
  testNoRecipientEmail: {
    id: 'Rules.testNoRecipientEmail',
    defaultMessage: 'Email: skipped, no email address',
    description: 'Test result',
  },
  testNoRecipientSms: {
    id: 'Rules.testNoRecipientSms',
    defaultMessage: 'SMS: skipped, no valid mobile number',
    description: 'Test result',
  },
  testNoConsentSms: {
    id: 'Rules.testNoConsentSms',
    defaultMessage: 'SMS: skipped, no consent',
    description: 'Test result',
  },
  testRuleMatched: {
    id: 'Rules.testRuleMatched',
    defaultMessage: 'matched',
    description: 'Rule result',
  },
  testRuleNotMatched: {
    id: 'Rules.testRuleNotMatched',
    defaultMessage: 'not matched',
    description: 'Rule result',
  },
  testRuleNotTriggered: {
    id: 'Rules.testRuleNotTriggered',
    defaultMessage: 'not triggered',
    description: 'Rule result',
  },
  testRuleDisabled: {
    id: 'Rules.testRuleDisabled',
    defaultMessage: 'disabled',
    description: 'Rule result',
  },
  testRuleLine: {
    id: 'Rules.testRuleLine',
    defaultMessage: '{name}: {result}',
    description: 'Rule result line',
  },
});
