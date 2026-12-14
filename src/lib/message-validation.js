import { parse } from '@formatjs/icu-messageformat-parser';

const safeKeyPattern = /^(shared|checkout|product)(\.[A-Za-z][A-Za-z0-9_]*)+$/;

export function validateTranslation(key, value) {
  if (typeof key !== 'string' || !safeKeyPattern.test(key)) {
    return 'Use a key under shared, checkout, or product.';
  }

  if (typeof value !== 'string' || value.length > 10000) {
    return 'Translation must be text of at most 10,000 characters.';
  }

  try {
    parse(value);
  } catch {
    return 'Translation is not a valid ICU message.';
  }

  return null;
}
