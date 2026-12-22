// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { initFaqLinks, openQuestionAt } from './faq-links';

/** One animation frame of the page, at the pace of a screen. */
const FRAME_MS = 16;

// The frames run on fake timers: a test moves the page on by frame, so every wait is exact.
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
    setTimeout(() => callback(performance.now()), FRAME_MS),
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Waits for `count` animation frames of the page. */
const frames = (count: number): Promise<unknown> =>
  vi.advanceTimersByTimeAsync(FRAME_MS * count);

/** A page with two questions: the first open, the second closed, and a plain element with an id. */
function makePage(): Document {
  const doc = document.implementation.createHTMLDocument('faq');
  doc.body.innerHTML = `
    <details id="faq-pagos" open><summary>Pagos</summary><p>Efectivo.</p></details>
    <details id="faq-envios"><summary>Envíos</summary><p>Gratis desde $30.</p></details>
    <p id="texto">Sin pregunta</p>`;
  return doc;
}

/** The window of the page as the question sees it: a scroll position, and the events a visitor sends. */
class PageView extends EventTarget {
  scrollY = 0;
}

/** Gives the document a window of its own, so the correction reads the scroll position of this test. */
function pageView(doc: Document): PageView {
  const view = new PageView();
  Object.defineProperty(doc, 'defaultView', {
    value: view,
    configurable: true,
  });
  return view;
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
 * sits now, so the question is at its margin when `top` is 96. Returns the spy of its scrolls, which
 * do not move anything: a test moves the page itself.
 */
function placed(
  question: HTMLDetailsElement,
  top: () => number,
): ReturnType<typeof vi.fn> {
  question.style.scrollMarginTop = '96px';
  question.getBoundingClientRect = () => ({ top: top() }) as DOMRect;
  const scroll = vi.fn();
  question.scrollIntoView = scroll;
  return scroll;
}

describe('openQuestionAt', () => {
  it('opens the closed question that the fragment names, and scrolls to it', () => {
    const doc = makePage();
    const question = doc.getElementById('faq-envios') as HTMLDetailsElement;
    const scroll = placed(question, () => 96);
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
    pageView(doc);
    const question = doc.getElementById('faq-envios') as HTMLDetailsElement;
    // The group still carries its start offset: the summary sits 40 px above its margin.
    const scroll = placed(question, () => 56);
    const animation = fakeAnimation(question.parentElement as Element);
    runningAnimations(doc, [animation]);

    openQuestionAt(doc, '#faq-envios');
    await frames(10);
    // The movement is still running, so the question is not corrected yet.
    expect(scroll).toHaveBeenCalledTimes(1);

    animation.finish();
    await frames(10);
    expect(scroll).toHaveBeenCalledTimes(2);
    expect(scroll).toHaveBeenLastCalledWith({ behavior: 'instant' });
  });

  it('does not scroll again when the question already sits at its margin', async () => {
    const doc = makePage();
    pageView(doc);
    const question = doc.getElementById('faq-envios') as HTMLDetailsElement;
    const scroll = placed(question, () => 96);

    openQuestionAt(doc, '#faq-envios');
    await frames(10);
    expect(scroll).toHaveBeenCalledTimes(1);
  });

  it('does not wait for an animation that never ends', async () => {
    const doc = makePage();
    pageView(doc);
    const question = doc.getElementById('faq-envios') as HTMLDetailsElement;
    const scroll = placed(question, () => 56);
    runningAnimations(doc, [
      fakeAnimation(question.parentElement as Element, Infinity),
    ]);

    openQuestionAt(doc, '#faq-envios');
    await frames(10);
    expect(scroll).toHaveBeenCalledTimes(2);
  });

  it('does not wait for an animation of an element the question does not sit in', async () => {
    const doc = makePage();
    pageView(doc);
    const question = doc.getElementById('faq-envios') as HTMLDetailsElement;
    const scroll = placed(question, () => 56);
    runningAnimations(doc, [
      fakeAnimation(doc.getElementById('texto') as Element),
    ]);

    openQuestionAt(doc, '#faq-envios');
    await frames(10);
    expect(scroll).toHaveBeenCalledTimes(2);
  });

  it('keeps its scroll margin in a page that reaches the question late, and aligns it then', async () => {
    const doc = makePage();
    const view = pageView(doc);
    const question = doc.getElementById('faq-envios') as HTMLDetailsElement;
    let top = 500;
    const scroll = placed(question, () => top);

    openQuestionAt(doc, '#faq-envios');
    // The visitor's page takes its time to start: the question is far, and nothing has moved yet.
    await frames(10);
    expect(scroll).toHaveBeenCalledTimes(1);

    // Our own smooth scroll arrives: the page moves until the question is 40 px above its margin.
    while (top > 56) {
      view.scrollY += 100;
      top = Math.max(56, top - 100);
      await frames(1);
    }
    await frames(10);
    expect(scroll).toHaveBeenCalledTimes(2);
    expect(scroll).toHaveBeenLastCalledWith({ behavior: 'instant' });
  });

  describe('when the visitor takes the page', () => {
    it.each(['wheel', 'touchstart', 'pointerdown', 'keydown'])(
      'gives way to a %s of the visitor, and does not scroll',
      async (type) => {
        const doc = makePage();
        const view = pageView(doc);
        const question = doc.getElementById('faq-envios') as HTMLDetailsElement;
        const scroll = placed(question, () => 56);
        const animation = fakeAnimation(question.parentElement as Element);
        runningAnimations(doc, [animation]);

        openQuestionAt(doc, '#faq-envios');
        await frames(2);
        view.dispatchEvent(new Event(type));
        animation.finish();
        await frames(20);
        expect(scroll).toHaveBeenCalledTimes(1);
      },
    );

    it('moves the page away from its margin with a drag, and the correction gives way', async () => {
      const doc = makePage();
      const view = pageView(doc);
      const question = doc.getElementById('faq-envios') as HTMLDetailsElement;
      let top = 56;
      const scroll = placed(question, () => top);

      openQuestionAt(doc, '#faq-envios');
      // A drag moves the page for a few frames, then the page stops with the question far from its margin.
      for (let step = 0; step < 3; step++) {
        view.scrollY += 50;
        top -= 50;
        await frames(1);
      }
      await frames(20);
      expect(scroll).toHaveBeenCalledTimes(1);
      // The visitor brings the question back to its place and the page stops: the correction has given way.
      top = 56;
      await frames(20);
      expect(scroll).toHaveBeenCalledTimes(1);
    });

    it('does not wait for a page that keeps moving, and does not scroll the question when it is over', async () => {
      const doc = makePage();
      const view = pageView(doc);
      const question = doc.getElementById('faq-envios') as HTMLDetailsElement;
      const scroll = placed(question, () => 56);

      openQuestionAt(doc, '#faq-envios');
      // The page scrolls every frame for longer than the wait allows.
      for (let frame = 0; frame < 200; frame++) {
        view.scrollY += 1;
        await frames(1);
      }
      // The page stops with the question at its margin, but the wait has run out: nothing is corrected.
      await frames(20);
      expect(scroll).toHaveBeenCalledTimes(1);
    });

    it('is not changed by a later question: a new address drops the correction still pending', async () => {
      const doc = makePage();
      pageView(doc);
      const envios = doc.getElementById('faq-envios') as HTMLDetailsElement;
      const pagos = doc.getElementById('faq-pagos') as HTMLDetailsElement;
      const scrollEnvios = placed(envios, () => 56);
      const scrollPagos = placed(pagos, () => 56);
      const animation = fakeAnimation(envios.parentElement as Element);
      runningAnimations(doc, [animation]);

      openQuestionAt(doc, '#faq-envios');
      openQuestionAt(doc, '#faq-pagos');
      animation.finish();
      await frames(20);
      expect(scrollEnvios).toHaveBeenCalledTimes(1);
      expect(scrollPagos).toHaveBeenCalledTimes(2);
    });

    it('drops the correction pending when the new address names no question', async () => {
      const doc = makePage();
      pageView(doc);
      const envios = doc.getElementById('faq-envios') as HTMLDetailsElement;
      const scroll = placed(envios, () => 56);
      const animation = fakeAnimation(envios.parentElement as Element);
      runningAnimations(doc, [animation]);

      openQuestionAt(doc, '#faq-envios');
      openQuestionAt(doc, '#texto');
      animation.finish();
      await frames(20);
      expect(scroll).toHaveBeenCalledTimes(1);
    });

    it('stops listening to the visitor once the correction is done', async () => {
      const doc = makePage();
      const view = pageView(doc);
      const removeListener = vi.spyOn(view, 'removeEventListener');
      const question = doc.getElementById('faq-envios') as HTMLDetailsElement;
      placed(question, () => 96);

      openQuestionAt(doc, '#faq-envios');
      await frames(20);
      for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
        expect(removeListener).toHaveBeenCalledWith(
          type,
          expect.any(Function),
          true,
        );
      }
    });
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
      const scroll = placed(question, () => 96);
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
