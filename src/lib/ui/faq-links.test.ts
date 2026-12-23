// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { initFaqLinks, openQuestionAt } from './faq-links';

/** A page with two questions: the first open, the second closed, and a plain element with an id. */
function makePage(): Document {
  const doc = document.implementation.createHTMLDocument('faq');
  doc.body.innerHTML = `
    <details id="faq-pagos" open><summary>Pagos</summary><p>Efectivo.</p></details>
    <details id="faq-envios"><summary>Envíos</summary><p>Gratis desde $30.</p></details>
    <p id="texto">Sin pregunta</p>`;
  return doc;
}

/** A window for the link tests: the address of a page at its root, with the given fragment. */
function makeWindow(hash = '') {
  return {
    location: {
      hash,
      pathname: '/',
      href: `https://tienda.test/${hash}`,
    },
    addEventListener: vi.fn(),
  };
}

/** Replaces the question's scroll with a spy, so a test sees whether the page scrolled to it. */
function spyOnScroll(question: HTMLDetailsElement): ReturnType<typeof vi.fn> {
  const scroll = vi.fn();
  question.scrollIntoView = scroll;
  return scroll;
}

describe('openQuestionAt', () => {
  it('opens the closed question that the fragment names, and scrolls to it', () => {
    const doc = makePage();
    const question = doc.getElementById('faq-envios') as HTMLDetailsElement;
    const scroll = spyOnScroll(question);
    expect(openQuestionAt(doc, '#faq-envios')).toBe(question);
    expect(question.open).toBe(true);
    expect(scroll).toHaveBeenCalledTimes(1);
  });

  it('reads the fragment with or without its #', () => {
    const doc = makePage();
    expect(openQuestionAt(doc, 'faq-envios')).toBe(
      doc.getElementById('faq-envios'),
    );
  });

  it('decodes an encoded fragment before it looks the id up', () => {
    const doc = makePage();
    doc.body.insertAdjacentHTML(
      'beforeend',
      '<details id="faq a b"><summary>x</summary></details>',
    );
    expect(openQuestionAt(doc, '#faq%20a%20b')).toBe(
      doc.getElementById('faq a b'),
    );
  });

  it.each([
    ['an empty fragment', ''],
    ['a lone #', '#'],
    ['an id that is not on the page', '#no-existe'],
    ['an element that is not a question', '#texto'],
    ['a fragment that is not valid percent-encoding', '#%E0%A4%A'],
  ])('does nothing for %s', (_case, hash) => {
    const doc = makePage();
    const before = doc.body.innerHTML;
    expect(openQuestionAt(doc, hash)).toBeUndefined();
    expect(doc.body.innerHTML).toBe(before);
  });

  it('shows the block of the question at full size, even before it has grown in', () => {
    const doc = makePage();
    const question = doc.getElementById('faq-envios') as HTMLDetailsElement;
    const block = doc.createElement('div');
    block.setAttribute('data-grow', '');
    block.setAttribute('data-grow-state', 'waiting');
    question.replaceWith(block);
    block.append(question);
    openQuestionAt(doc, '#faq-envios');
    expect(block.getAttribute('data-grow-state')).toBe('done');
  });

  it('leaves a question that is already open open', () => {
    const doc = makePage();
    expect(openQuestionAt(doc, '#faq-pagos')?.open).toBe(true);
  });
});

describe('initFaqLinks', () => {
  it('opens the question of the address when the page loads', () => {
    const doc = makePage();
    const win = makeWindow('#faq-envios');
    initFaqLinks(doc, win as unknown as Window);
    expect((doc.getElementById('faq-envios') as HTMLDetailsElement).open).toBe(
      true,
    );
  });

  it('opens the question again when the fragment changes while the page is open', () => {
    const doc = makePage();
    const win = makeWindow();
    initFaqLinks(doc, win as unknown as Window);
    expect(win.addEventListener).toHaveBeenCalledWith(
      'hashchange',
      expect.any(Function),
    );
    const onHashChange = win.addEventListener.mock.calls[0]?.[1] as () => void;
    win.location.hash = '#faq-envios';
    onHashChange();
    expect((doc.getElementById('faq-envios') as HTMLDetailsElement).open).toBe(
      true,
    );
  });

  it('opens a closed question again when a link to it is clicked a second time', () => {
    const doc = makePage();
    const question = doc.getElementById('faq-envios') as HTMLDetailsElement;
    const link = doc.createElement('a');
    link.setAttribute('href', '#faq-envios');
    doc.body.append(link);
    initFaqLinks(doc, makeWindow() as unknown as Window);

    link.click();
    expect(question.open).toBe(true);
    question.open = false;
    link.click();
    expect(question.open).toBe(true);
  });

  it('opens the question of a link to this page, written with its path', () => {
    const doc = makePage();
    const question = doc.getElementById('faq-envios') as HTMLDetailsElement;
    const link = doc.createElement('a');
    link.setAttribute('href', '/#faq-envios');
    doc.body.append(link);
    initFaqLinks(doc, makeWindow() as unknown as Window);

    question.open = false;
    link.click();
    expect(question.open).toBe(true);
  });

  it.each([
    ['a link to another page', '/nosotros/#faq-envios'],
    ['a link without a fragment', '/'],
    ['a fragment that names no question', '#texto'],
  ])('leaves the questions alone for %s', (_case, href) => {
    const doc = makePage();
    const question = doc.getElementById('faq-envios') as HTMLDetailsElement;
    const link = doc.createElement('a');
    link.setAttribute('href', href);
    doc.body.append(link);
    initFaqLinks(doc, makeWindow() as unknown as Window);

    link.click();
    expect(question.open).toBe(false);
  });

  it.each([
    ['a ctrl click', { ctrlKey: true }],
    ['a meta click', { metaKey: true }],
    ['a shift click', { shiftKey: true }],
    ['an alt click', { altKey: true }],
    ['a middle click', { button: 1 }],
  ])(
    'leaves this page where it is for %s on a link to a question',
    (_case, init) => {
      const doc = makePage();
      const question = doc.getElementById('faq-envios') as HTMLDetailsElement;
      const scroll = spyOnScroll(question);
      const link = doc.createElement('a');
      link.setAttribute('href', '#faq-envios');
      doc.body.append(link);
      initFaqLinks(doc, makeWindow() as unknown as Window);

      link.dispatchEvent(new MouseEvent('click', { bubbles: true, ...init }));
      expect(question.open).toBe(false);
      expect(scroll).not.toHaveBeenCalled();
    },
  );
});
