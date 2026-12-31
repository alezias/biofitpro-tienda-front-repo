// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import component from '../../components/site/PreviewScripts.astro?raw';
import { startPreviewScripts } from './preview-starts';

const SLIDE =
  '<div data-photo-slide><div data-zoom-stage><img data-zoom-photo alt=""></div></div>';
const THUMB = '<button type="button" data-photo-choose></button>';

describe('startPreviewScripts', () => {
  /** A page with a product of one photo, started. The patch is what the preview does to it. */
  function start() {
    document.body.innerHTML = `<div id="frame" data-photo-zoom data-zoom="closed">
      <div data-zoom-stage><img data-zoom-photo alt=""></div>
      <button type="button" data-zoom-button data-label-in="Ampliar" data-label-out="Reducir"></button>
    </div>`;
    const doc = document.implementation.createHTMLDocument('vista');
    doc.body.append(...document.body.children);
    startPreviewScripts(doc);
    const patched = (html: string) => {
      if (html) doc.body.innerHTML = html;
      doc.dispatchEvent(new Event('cms:updated'));
    };
    return { doc, patched };
  }

  it('wires the photo row of a product that got its second photo, once', () => {
    const { doc, patched } = start();
    patched(
      `<div data-photo-gallery><div data-photo-row>${SLIDE}${SLIDE}</div>${THUMB}${THUMB}</div>`,
    );
    patched('');
    const row = doc.querySelector('[data-photo-row]') as HTMLElement;
    Object.defineProperty(row, 'clientWidth', { value: 300 });
    const scrollTo = vi.fn();
    row.scrollTo = scrollTo;

    // A third photo, put in after the start.
    row.insertAdjacentHTML('beforeend', SLIDE);
    doc
      .querySelector('[data-photo-gallery]')
      ?.insertAdjacentHTML('beforeend', THUMB);
    patched('');
    doc.querySelectorAll<HTMLElement>('[data-photo-choose]')[2]?.click();

    expect(scrollTo.mock.calls).toEqual([[{ left: 600 }]]);
  });

  it('is gated on the one value the CMS preview server defines', () => {
    // Any other name would be false there, and the preview would get no script at all.
    expect(component).toContain('if (import.meta.env.CMS_PREVIEW) {');
  });

  it('keeps one listener on a frame started twice', () => {
    const { doc, patched } = start();
    patched('');
    const frame = doc.getElementById('frame') as HTMLElement;
    doc.querySelector<HTMLElement>('[data-zoom-button]')?.click();
    expect(frame.dataset.zoom).toBe('open');
  });
});
