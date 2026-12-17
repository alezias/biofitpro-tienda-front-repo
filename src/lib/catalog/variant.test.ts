import { describe, expect, it } from 'vitest';
import { isDefaultVariant, variantLabel } from './variant';

describe('isDefaultVariant', () => {
  it.each(['', 'Default', 'Default Title', 'default title', '  DEFAULT  '])(
    'is true for %j',
    (title) => {
      expect(isDefaultVariant(title)).toBe(true);
    },
  );

  it.each(['Defaults', 'Default size', 'Sabor Default', 'Mango', 'Única'])(
    'is false for %j',
    (title) => {
      expect(isDefaultVariant(title)).toBe(false);
    },
  );
});

describe('variantLabel', () => {
  it('shows nothing for the default variant', () => {
    expect(variantLabel('Default Title')).toBe('');
  });

  it('shows any other variant title', () => {
    expect(variantLabel('Mango')).toBe('Mango');
  });
});
