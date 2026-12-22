// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { initFaqLinks, openQuestionAt } from './faq-links';

// Frames at the pace of a screen, so the page's waits last as long as they do in a browser.
beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
    setTimeout(() => callback(performance.now()), 16),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** A page with two questions: the first open, the second closed, and a plain element with an id. */
function makePage(): Document {
  const doc = document.implementation.createHTMLDocument('faq');
  doc.body.innerHTML = `
    <details id="faq-pagos" open><summary>Pagos</summary><p>Efectivo.</p></details>
    <details id="faq-envios"><summary>Envíos</summary><p>Gratis desde $30.</p></details>
    <p id="texto">Sin pregunta</p>`;
  return doc;
}

/** A stand-in for one running animation: its target, and a way to finish it. */
interface FakeAnimation {
  effect: { target: Element; getTiming: () => { iterations: number } };
  finished: Promise<void>;
  /** Ends the animation: it is no longer reported as running. */
  finish: () => void;
  ended: boolean;
}

function fakeAnimation(target: Element, iterations = 1): FakeAnimation {
  let resolve = (): void => undefined;
  const finished = new Promise<void>((done) => {
    resolve = done;
  });
  const animation: FakeAnimation = {
    effect: { target, getTiming: () => ({ iterations }) },
    finished,
    finish: () => {
      animation.ended = true;
      resolve();
    },
    ended: false,
  };
  return animation;
}

/** Gives the document the animations it reports as running: the ones that have not ended. */
function runningAnimations(doc: Document, animations: FakeAnimation[]): void {
  Object.defineProperty(doc, 'getAnimations', {
    value: () => animations.filter((animation) => !animation.ended),
    configurable: true,
  });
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

/**
 * Gives the question a scroll margin of 96 px, and a place on the screen: `top` is where its summary
 * sits, so the question is at its margin when `top` is 96. Returns its scroll spy.
 */
function placed(
  question: HTMLDetailsElement,
  top: number,
): ReturnType<typeof vi.fn> {
  question.style.scrollMarginTop = '96px';
  question.getBoundingClientRect = () => ({ top }) as DOMRect;
  const scroll = vi.fn();
  question.scrollIntoView = scroll;
  return scroll;
}

/** Waits for the time a page takes to be still: a few animation frames. */
const afterStill = (): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, 300));

describe('openQuestionAt', () => {
  it('opens the closed question that the fragment names, and scrolls to it', () => {
    const doc = makePage();
    const question = doc.getElementById('faq-envios') as HTMLDetailsElement;
    const scroll = placed(question, 96);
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

  it('leaves a question that is already open open', () => {
    const doc = makePage();
    expect(openQuestionAt(doc, '#faq-pagos')?.open).toBe(true);
  });

  it('aligns the question to its margin once the movement of its group has finished', async () => {
    const doc = makePage();
    const question = doc.getElementById('faq-envios') as HTMLDetailsElement;
    // The group still carries its start offset: the summary sits 40 px above its margin.
    const scroll = placed(question, 56);
    const animation = fakeAnimation(question.parentElement as Element);
    runningAnimations(doc, [animation]);

    openQuestionAt(doc, '#faq-envios');
    await afterStill();
    // The movement is still running, so the question is not corrected yet.
    expect(scroll).toHaveBeenCalledTimes(1);

    animation.finish();
    await vi.waitFor(() => expect(scroll).toHaveBeenCalledTimes(2));
    expect(scroll).toHaveBeenLastCalledWith({ behavior: 'instant' });
  });

  it('does not scroll again when the question already sits at its margin', async () => {
    const doc = makePage();
    const question = doc.getElementById('faq-envios') as HTMLDetailsElement;
    const scroll = placed(question, 96);

    openQuestionAt(doc, '#faq-envios');
    await afterStill();
    expect(scroll).toHaveBeenCalledTimes(1);
  });

  it('does not wait for an animation that never ends', async () => {
    const doc = makePage();
    const question = doc.getElementById('faq-envios') as HTMLDetailsElement;
    const scroll = placed(question, 56);
    runningAnimations(doc, [
      fakeAnimation(question.parentElement as Element, Infinity),
    ]);

    openQuestionAt(doc, '#faq-envios');
    await vi.waitFor(() => expect(scroll).toHaveBeenCalledTimes(2));
  });

  it('does not wait for an animation of an element the question does not sit in', async () => {
    const doc = makePage();
    const question = doc.getElementById('faq-envios') as HTMLDetailsElement;
    const scroll = placed(question, 56);
    runningAnimations(doc, [
      fakeAnimation(doc.getElementById('texto') as Element),
    ]);

    openQuestionAt(doc, '#faq-envios');
    await vi.waitFor(() => expect(scroll).toHaveBeenCalledTimes(2));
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
});
