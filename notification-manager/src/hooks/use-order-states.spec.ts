import { toOrderStateOptions } from './use-order-states';

describe('toOrderStateOptions', () => {
  it('uses the key as value and the localized name as label', () => {
    expect(
      toOrderStateOptions(
        [
          {
            id: '1',
            key: 'picking',
            nameAllLocales: [
              { locale: 'de-DE', value: 'Kommissionierung' },
              { locale: 'en-US', value: 'Picking' },
            ],
          },
        ],
        'en-US'
      )
    ).toEqual([
      { value: 'picking', label: 'Picking (picking)', isDisabled: false },
    ]);
  });

  it('falls back to another locale and disables states without a key', () => {
    const options = toOrderStateOptions(
      [
        {
          id: '1',
          key: null,
          nameAllLocales: [{ locale: 'de-DE', value: 'Ohne Key' }],
        },
        { id: '2', key: 'a', nameAllLocales: [] },
      ],
      'en-US'
    );
    expect(options).toEqual([
      { value: 'a', label: 'a (a)', isDisabled: false },
      { value: '1', label: 'Ohne Key', isDisabled: true },
    ]);
  });
});
