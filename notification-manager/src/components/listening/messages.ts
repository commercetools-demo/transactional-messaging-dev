import { defineMessages } from 'react-intl';

export default defineMessages({
  title: {
    id: 'Listening.title',
    defaultMessage: 'Listening',
    description: 'Page title',
  },
  subTitle: {
    id: 'Listening.subTitle',
    defaultMessage:
      'Choose which commercetools messages the connector receives. Changes apply to the Subscription immediately.',
    description: 'Page subtitle',
  },
  resourceOrder: {
    id: 'Listening.resourceOrder',
    defaultMessage: 'Orders',
    description: 'Section title',
  },
  resourceCustomer: {
    id: 'Listening.resourceCustomer',
    defaultMessage: 'Customers',
    description: 'Section title',
  },
  resourcePasswordToken: {
    id: 'Listening.resourcePasswordToken',
    defaultMessage: 'Customer password reset tokens',
    description: 'Section title',
  },
  selectAll: {
    id: 'Listening.selectAll',
    defaultMessage: 'All message types',
    description: 'Checkbox label',
  },
  hasProfile: {
    id: 'Listening.hasProfile',
    defaultMessage: 'Has its own template variables',
    description: 'Badge on a message type that has a dedicated data profile',
  },
  save: { id: 'Listening.save', defaultMessage: 'Save', description: 'Button' },
  revert: {
    id: 'Listening.revert',
    defaultMessage: 'Revert',
    description: 'Button',
  },
  apply: {
    id: 'Listening.apply',
    defaultMessage: 'Apply saved settings to the Subscription',
    description: 'Button',
  },
  inSync: {
    id: 'Listening.inSync',
    defaultMessage: 'The Subscription delivers exactly these messages.',
    description: 'Status',
  },
  outOfSync: {
    id: 'Listening.outOfSync',
    defaultMessage:
      'The Subscription delivers different messages than saved here. Added: {added}. Removed: {removed}.',
    description: 'Status',
  },
  noSubscription: {
    id: 'Listening.noSubscription',
    defaultMessage:
      'The connector is not deployed in this Project. Your selection is saved and applied on the next deployment.',
    description: 'Status',
  },
  forbidden: {
    id: 'Listening.forbidden',
    defaultMessage:
      'Subscription status is visible to users with the Manage permission.',
    description: 'Status',
  },
  invalidStored: {
    id: 'Listening.invalidStored',
    defaultMessage:
      'The saved listening settings are invalid ({errors}). The defaults are shown; saving replaces them.',
    description: 'Warning',
  },
  none: {
    id: 'Listening.none',
    defaultMessage: 'none',
    description: 'Placeholder in the diff',
  },
  saved: {
    id: 'Listening.saved',
    defaultMessage: 'Listening settings saved and applied.',
    description: 'Notification',
  },
  savedNotApplied: {
    id: 'Listening.savedNotApplied',
    defaultMessage:
      'Settings saved, but the Subscription was not updated: {message}',
    description: 'Notification',
  },
  conflict: {
    id: 'Listening.conflict',
    defaultMessage:
      'Someone else changed the listening settings. Review and save again.',
    description: 'Notification',
  },
  saveError: {
    id: 'Listening.saveError',
    defaultMessage: 'Could not save: {message}',
    description: 'Notification',
  },
  applied: {
    id: 'Listening.applied',
    defaultMessage: 'Subscription updated.',
    description: 'Notification',
  },
});
