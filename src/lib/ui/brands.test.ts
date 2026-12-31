// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { initBrands } from './brands';

describe('initBrands', () => {
  it('opens the section of a button drawn after the start, with one listener', () => {
    const doc = document.implementation.createHTMLDocument('marcas');
    const listen = vi.spyOn(doc, 'addEventListener');
    initBrands(doc);
    initBrands(doc);
    doc.body.innerHTML = `<section data-brands><ul><li><a href="/a">A</a></li></ul>
      <div data-brands-more><button type="button">Ver más</button></div></section>`;

    doc.querySelector('button')?.click();

    expect(doc.querySelector('section')?.dataset.open).toBe('');
    expect(listen).toHaveBeenCalledTimes(1);
  });
});
