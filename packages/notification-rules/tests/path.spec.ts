import { readPath } from '../src';
import { sampleContext } from './helpers';

describe('readPath', () => {
  const context = sampleContext();
  it('reads nested values', () => {
    expect(readPath(context, 'order.shippingCountry')).toBe('DE');
    expect(readPath(context, 'order.custom.tier')).toBe('gold');
  });
  it('returns undefined for a missing segment', () => {
    expect(readPath(context, 'order.nope.deeper')).toBeUndefined();
    expect(readPath(sampleContext({ order: undefined }), 'order.orderState')).toBeUndefined();
  });
  it('refuses prototype access', () => {
    for (const path of ['__proto__', 'order.__proto__', 'constructor', 'order.constructor.name', 'prototype']) {
      expect(readPath(context, path)).toBeUndefined();
    }
  });
  it('does not walk arrays by index', () => {
    expect(readPath(context, 'order.skus.0')).toBeUndefined();
    expect(readPath(context, 'order.skus.length')).toBeUndefined();
  });
});
