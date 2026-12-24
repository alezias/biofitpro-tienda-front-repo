import { describe, expect, it } from 'vitest';
import { middleRow, pageUrls, readReport } from './lighthouse.ts';

describe('pageUrls', () => {
  it('measures the given pages on the given site', () => {
    expect(pageUrls('https://example.com/', ['/contacto/', 'faq/'])).toEqual([
      'https://example.com/contacto/',
      'https://example.com/faq/',
    ]);
  });

  it('falls back to the default pages', () => {
    expect(pageUrls('https://example.com', [])).toContain(
      'https://example.com/tienda/',
    );
  });

  it.each(['/a?b', '/a b', 'https://other.com/'])('refuses %s', (page) => {
    expect(() => pageUrls('https://example.com', [page])).toThrow(
      'is not a page path',
    );
  });
});

describe('readReport', () => {
  const audit = (numericValue: number) => ({ numericValue });
  const report = {
    categories: {
      performance: { score: 0.82 },
      accessibility: { score: 1 },
      'best-practices': { score: 1 },
      seo: { score: 0.9 },
    },
    audits: {
      'largest-contentful-paint': audit(2400),
      'total-blocking-time': audit(630),
      'cumulative-layout-shift': audit(0),
    },
  };

  it('reads scores out of 100 and the timings', () => {
    expect(readReport(report)).toEqual({
      Performance: 82,
      Accessibility: 100,
      'Best practices': 100,
      SEO: 90,
      'Main content (s)': 2.4,
      'Blocked (ms)': 630,
      'Layout shift': 0,
    });
  });

  it('says what is missing', () => {
    expect(() => readReport({ ...report, categories: {} })).toThrow(
      'no categories.performance.score',
    );
  });
});

describe('middleRow', () => {
  it('takes the middle value of each column by size, not by text order', () => {
    expect(
      middleRow([
        { a: 100, b: 1 },
        { a: 82, b: 3 },
        { a: 9, b: 2.456 },
      ]),
    ).toEqual({ a: 82, b: 2.46 });
  });
});
