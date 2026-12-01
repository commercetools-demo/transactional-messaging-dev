import { parseNotificationMapping } from '../../shared/mappings/notification-mapping';
import {
  buildMappingValue,
  emptyFormValues,
  hasFormErrors,
  validateMappingForm,
  type MappingFormValues,
} from './mapping-helpers';

const TEMPLATE_KEY = '7b0c2f6e-2d8a-4c1e-9f3b-5a6d7e8f9a0b';

const values = (
  overrides: Partial<MappingFormValues> = {}
): MappingFormValues => ({
  ...emptyFormValues(),
  notification: 'order-confirmation',
  channel: 'email',
  enabled: true,
  templateKey: TEMPLATE_KEY,
  ...overrides,
});

describe('validateMappingForm', () => {
  it('accepts a valid template ID for email and SMS', () => {
    expect(hasFormErrors(validateMappingForm(values()))).toBe(false);
    expect(hasFormErrors(validateMappingForm(values({ channel: 'sms' })))).toBe(
      false
    );
  });

  it('requires a notification', () => {
    expect(validateMappingForm(values({ notification: '' })).notification).toBe(
      'required'
    );
  });

  it('requires a template', () => {
    expect(validateMappingForm(values({ templateKey: '  ' })).templateKey).toBe(
      'required'
    );
  });

  it('blocks a duplicate when creating, but not when editing', () => {
    const existing = ['order-confirmation-email'];
    expect(validateMappingForm(values(), existing).notification).toBe(
      'duplicate'
    );
    expect(hasFormErrors(validateMappingForm(values(), []))).toBe(false);
    expect(
      validateMappingForm(values({ channel: 'sms' }), existing).notification
    ).toBeUndefined();
  });
});

describe('buildMappingValue', () => {
  it.each(['email', 'sms'] as const)(
    'builds a %s value that the connector parser accepts',
    (channel) => {
      const value = buildMappingValue(values({ channel }));
      expect(value).toEqual({
        schemaVersion: 3,
        notification: 'order-confirmation',
        channel,
        enabled: true,
        templateKey: TEMPLATE_KEY,
      });
      expect(parseNotificationMapping(value)).toEqual(value);
    }
  );

  it('trims the template key', () => {
    expect(
      buildMappingValue(values({ templateKey: ` ${TEMPLATE_KEY} ` }))
        .templateKey
    ).toBe(TEMPLATE_KEY);
  });

  it('throws when no notification is selected', () => {
    expect(() => buildMappingValue(values({ notification: '' }))).toThrow(
      'A notification must be selected.'
    );
  });
});
