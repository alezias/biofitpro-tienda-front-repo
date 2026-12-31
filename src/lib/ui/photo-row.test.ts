// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { initPhotoRow, photoAt } from './photo-row';

describe('photoAt', () => {
  it.each([
    [0, 0],
    [99, 0],
    [151, 1],
    [500, 2],
    [-200, 0],
    [9999, 2],
  ])('a row 300 wide scrolled to %i shows photo %i', (left, index) => {
    expect(photoAt(left, 300, 3)).toBe(index);
  });

  it('is the first for a row with no width or no photos', () => {
    expect(photoAt(300, 0, 3)).toBe(0);
    expect(photoAt(300, 300, 0)).toBe(0);
  });
});

describe('initPhotoRow', () => {
  function gallery(): HTMLElement {
    document.body.innerHTML = `<div id="g">
      <div data-photo-row><div data-photo-slide></div><div data-photo-slide></div></div>
      <span data-photo-dot></span><span data-photo-dot></span>
      <button data-photo-choose></button><button data-photo-choose></button>
    </div>`;
    return document.getElementById('g') as HTMLElement;
  }

  const marked = (root: HTMLElement) =>
    ['[data-photo-slide]', '[data-photo-dot]'].map((selector) =>
      [...root.querySelectorAll(selector)].map((e) =>
        e.hasAttribute('data-current'),
      ),
    );
  const pressed = (root: HTMLElement) =>
    [...root.querySelectorAll('[data-photo-choose]')].map((b) =>
      b.getAttribute('aria-current'),
    );

  it('marks the photo on screen as the row scrolls', () => {
    const root = gallery();
    const row = root.querySelector('[data-photo-row]') as HTMLElement;
    Object.defineProperty(row, 'clientWidth', { value: 300 });
    initPhotoRow(root);
    expect(marked(root)).toEqual([
      [true, false],
      [true, false],
    ]);
    row.scrollLeft = 300;
    row.dispatchEvent(new Event('scroll'));
    expect(marked(root)).toEqual([
      [false, true],
      [false, true],
    ]);
    expect(pressed(root)).toEqual(['false', 'true']);
  });

  it('scrolls to the photo of the small photo pressed', () => {
    const root = gallery();
    const row = root.querySelector('[data-photo-row]') as HTMLElement;
    Object.defineProperty(row, 'clientWidth', { value: 300 });
    const scrollTo = vi.fn();
    row.scrollTo = scrollTo;
    initPhotoRow(root);
    root.querySelectorAll<HTMLElement>('[data-photo-choose]')[1]?.click();
    expect(scrollTo.mock.calls).toEqual([[{ left: 300 }]]);
  });

  it('counts a photo added later, and a second start adds no listener', () => {
    const root = gallery();
    const row = root.querySelector('[data-photo-row]') as HTMLElement;
    Object.defineProperty(row, 'clientWidth', { value: 300 });
    const scrollTo = vi.fn();
    row.scrollTo = scrollTo;
    initPhotoRow(root);
    row.insertAdjacentHTML('beforeend', '<div data-photo-slide></div>');
    root.insertAdjacentHTML(
      'beforeend',
      '<span data-photo-dot></span><button data-photo-choose></button>',
    );
    row.scrollLeft = 600;
    initPhotoRow(root);
    expect(marked(root)).toEqual([
      [false, false, true],
      [false, false, true],
    ]);
    root.querySelectorAll<HTMLElement>('[data-photo-choose]')[2]?.click();
    expect(scrollTo.mock.calls).toEqual([[{ left: 600 }]]);
  });

  it('does nothing without a row', () => {
    document.body.innerHTML =
      '<div id="g"><button data-photo-choose></button></div>';
    const root = document.getElementById('g') as HTMLElement;
    initPhotoRow(root);
    expect(pressed(root)).toEqual([null]);
  });
});
