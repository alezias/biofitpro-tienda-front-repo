import { describe, expect, it } from 'vitest';
import { fill } from './text';

describe('fill', () => {
  it('replaces each {name} placeholder with its value', () => {
    expect(fill('Add {title} x{n}', { title: 'Tee', n: 2 })).toBe('Add Tee x2');
  });

  it('keeps a placeholder that has no value', () => {
    expect(fill('Hello {name}', {})).toBe('Hello {name}');
  });
});
