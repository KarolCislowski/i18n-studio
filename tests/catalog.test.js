import test from 'node:test';
import assert from 'node:assert/strict';
import { setCatalogValue, validateTranslation } from '../src/lib/catalog.js';

test('accepts valid ICU messages and translation namespaces', () => {
  assert.equal(validateTranslation('product.reviews', '{count, plural, one {# review} other {# reviews}}'), null);
});

test('rejects malformed ICU messages and unsafe translation keys', () => {
  assert.match(validateTranslation('product.reviews', '{count, plural, one {review}'), /ICU/);
  assert.match(validateTranslation('__proto__.polluted', 'no'), /key under/);
  assert.match(validateTranslation('product.title', 'x'.repeat(10001)), /10,000/);
});

test('creates nested catalog entries without replacing neighboring messages', () => {
  const catalog = { Catalog: { product: { title: 'Tote' } } };
  setCatalogValue(catalog, 'product.description', 'Canvas bag');

  assert.deepEqual(catalog.Catalog.product, {
    title: 'Tote',
    description: 'Canvas bag',
  });
});
