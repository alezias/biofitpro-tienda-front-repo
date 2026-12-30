// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import {
  CENTER_ORIGIN,
  clampPercent,
  type FrameRect,
  formatOrigin,
  initPhotoZoom,
  originFromPointer,
  resolveZoom,
  zoomView,
} from './photo-zoom';

const LABELS = { zoomIn: 'Ampliar foto', zoomOut: 'Reducir foto' };
const RECT: FrameRect = { left: 100, top: 50, width: 200, height: 400 };

describe('clampPercent', () => {
  it.each([
    [-0.01, 0],
    [0, 0],
    [0.01, 0.01],
    [50, 50],
    [99.99, 99.99],
    [100, 100],
    [100.01, 100],
    [Number.NaN, 50],
    [Number.POSITIVE_INFINITY, 50],
    [Number.NEGATIVE_INFINITY, 50],
  ])('turns %p into %p', (value, expected) => {
    expect(clampPercent(value)).toBe(expected);
  });
});

describe('originFromPointer', () => {
  it.each([
    ['the top left corner', { x: 100, y: 50 }, { x: 0, y: 0 }],
    ['the bottom right corner', { x: 300, y: 450 }, { x: 100, y: 100 }],
    ['the middle', { x: 200, y: 250 }, { x: 50, y: 50 }],
    [
      'a quarter across, three quarters down',
      { x: 150, y: 350 },
      { x: 25, y: 75 },
    ],
    ['left of the frame', { x: 99, y: 250 }, { x: 0, y: 50 }],
    ['right of the frame', { x: 301, y: 250 }, { x: 100, y: 50 }],
    ['above the frame', { x: 200, y: 49 }, { x: 50, y: 0 }],
    ['below the frame', { x: 200, y: 451 }, { x: 50, y: 100 }],
    ['far outside on both axes', { x: -900, y: 9000 }, { x: 0, y: 100 }],
  ])('maps %s', (_label, pointer, expected) => {
    expect(originFromPointer(pointer, RECT)).toEqual(expected);
  });

  it('measures each axis against its own size', () => {
    expect(
      originFromPointer(
        { x: 10, y: 10 },
        { left: 0, top: 0, width: 40, height: 20 },
      ),
    ).toEqual({ x: 25, y: 50 });
  });

  it.each([
    ['no width', { left: 0, top: 0, width: 0, height: 400 }, { x: 50, y: 25 }],
    ['no height', { left: 0, top: 0, width: 200, height: 0 }, { x: 25, y: 50 }],
    [
      'a negative width',
      { left: 0, top: 0, width: -5, height: 400 },
      { x: 50, y: 25 },
    ],
    [
      'a negative height',
      { left: 0, top: 0, width: 200, height: -5 },
      { x: 25, y: 50 },
    ],
  ])('keeps the middle on an axis with %s', (_label, rect, expected) => {
    expect(originFromPointer({ x: 50, y: 100 }, rect)).toEqual(expected);
  });
});

describe('formatOrigin', () => {
  it('writes a CSS transform-origin value', () => {
    expect(formatOrigin({ x: 12.5, y: 100 })).toBe('12.5% 100%');
    expect(formatOrigin(CENTER_ORIGIN)).toBe('50% 50%');
  });
});

describe('zoomView', () => {
  it('describes the closed state', () => {
    expect(zoomView(false, LABELS)).toEqual({
      open: false,
      pressed: 'false',
      label: 'Ampliar foto',
    });
  });

  it('describes the open state', () => {
    expect(zoomView(true, LABELS)).toEqual({
      open: true,
      pressed: 'true',
      label: 'Reducir foto',
    });
  });
});

describe('resolveZoom', () => {
  it.each([
    [true, true, LABELS],
    [false, true, undefined],
    [true, false, undefined],
    [false, false, undefined],
  ])(
    'with the flag %p and a photo %p gives %p',
    (enabled, hasPhoto, expected) => {
      expect(resolveZoom(enabled, hasPhoto, LABELS)).toBe(expected);
    },
  );
});

interface Fixture {
  root: HTMLElement;
  button: HTMLButtonElement;
  photo: HTMLImageElement;
  stage: HTMLElement;
  elsewhere: HTMLButtonElement;
  dispose: () => void;
}

/** The frame as the gallery draws it, a chip of the flavor row outside it, and the script wired. */
function setup(markup?: string): Fixture {
  document.body.innerHTML =
    markup ??
    `<div id="root" data-photo-zoom data-zoom="closed">
      <div data-zoom-stage>
        <img data-zoom-photo src="/a.jpg" alt="Whey">
      </div>
      <button type="button" data-zoom-button data-label-in="Ampliar foto" data-label-out="Reducir foto" aria-pressed="false" aria-label="Ampliar foto"></button>
    </div>
    <button type="button" id="elsewhere">Vainilla</button>`;
  const $ = <T extends HTMLElement>(selector: string): T =>
    document.querySelector(selector) as T;
  const root = $<HTMLElement>('#root');
  root.getBoundingClientRect = () =>
    ({ left: 100, top: 50, width: 200, height: 400 }) as DOMRect;
  return {
    root,
    button: $<HTMLButtonElement>('[data-zoom-button]'),
    photo: $<HTMLImageElement>('[data-zoom-photo]'),
    stage: $('[data-zoom-stage]'),
    elsewhere: $<HTMLButtonElement>('#elsewhere'),
    dispose: initPhotoZoom(root),
  };
}

let current: Fixture | undefined;
function start(markup?: string): Fixture {
  current = setup(markup);
  return current;
}

afterEach(() => {
  current?.dispose();
  current = undefined;
  document.body.innerHTML = '';
});

function pointer(
  type: string,
  init: { clientX: number; clientY: number; pointerType?: string },
): Event {
  const event = new MouseEvent(type, { bubbles: true, ...init });
  Object.defineProperty(event, 'pointerType', { value: init.pointerType });
  return event;
}

describe('initPhotoZoom: the button', () => {
  it('starts closed and opens on a click', () => {
    const { root, button } = start();
    expect(root.dataset.zoom).toBe('closed');
    button.click();
    expect(root.dataset.zoom).toBe('open');
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(button.getAttribute('aria-label')).toBe('Reducir foto');
  });

  it('closes on a second click and restores the label', () => {
    const { root, button } = start();
    button.click();
    button.click();
    expect(root.dataset.zoom).toBe('closed');
    expect(button.getAttribute('aria-pressed')).toBe('false');
    expect(button.getAttribute('aria-label')).toBe('Ampliar foto');
  });

  it('centres the zoom it opens', () => {
    const { stage, button } = start();
    button.click();
    expect(stage.style.transformOrigin).toBe('50% 50%');
  });

  it('keeps the origin it had when it closes', () => {
    const { stage, photo, button } = start();
    photo.dispatchEvent(pointer('click', { clientX: 150, clientY: 350 }));
    button.click();
    expect(stage.style.transformOrigin).toBe('25% 75%');
  });
});

describe('initPhotoZoom: the photo', () => {
  it('opens on a click and sets the origin under the pointer', () => {
    const { root, photo, stage, button } = start();
    photo.dispatchEvent(pointer('click', { clientX: 150, clientY: 350 }));
    expect(root.dataset.zoom).toBe('open');
    expect(stage.style.transformOrigin).toBe('25% 75%');
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(button.getAttribute('aria-label')).toBe('Reducir foto');
  });

  it('clamps the origin of a click outside the frame', () => {
    const { photo, stage } = start();
    photo.dispatchEvent(pointer('click', { clientX: 5000, clientY: -5000 }));
    expect(stage.style.transformOrigin).toBe('100% 0%');
  });

  it('closes on a second click', () => {
    const { root, photo, button } = start();
    photo.click();
    photo.click();
    expect(root.dataset.zoom).toBe('closed');
    expect(button.getAttribute('aria-pressed')).toBe('false');
  });
});

describe('initPhotoZoom: following the pointer', () => {
  it.each([
    ['a mouse', 'mouse'],
    ['a pen', 'pen'],
    ['an event with no pointer type', undefined],
  ])('moves the origin with %s while open', (_label, pointerType) => {
    const { root, button, stage } = start();
    button.click();
    root.dispatchEvent(
      pointer('pointermove', { clientX: 120, clientY: 90, pointerType }),
    );
    expect(stage.style.transformOrigin).toBe('10% 10%');
  });

  it('clamps the origin to the edges of the frame', () => {
    const { root, button, stage } = start();
    button.click();
    root.dispatchEvent(pointer('pointermove', { clientX: 0, clientY: 9999 }));
    expect(stage.style.transformOrigin).toBe('0% 100%');
    root.dispatchEvent(pointer('pointermove', { clientX: 9999, clientY: 0 }));
    expect(stage.style.transformOrigin).toBe('100% 0%');
  });

  it('ignores a pointer that moves while the photo is closed', () => {
    const { root, stage } = start();
    root.dispatchEvent(pointer('pointermove', { clientX: 120, clientY: 90 }));
    expect(stage.style.transformOrigin).toBe('');
  });

  it('ignores a finger on the screen', () => {
    const { root, button, stage } = start();
    button.click();
    root.dispatchEvent(
      pointer('pointermove', {
        clientX: 120,
        clientY: 90,
        pointerType: 'touch',
      }),
    );
    expect(stage.style.transformOrigin).toBe('50% 50%');
  });
});

describe('initPhotoZoom: closing', () => {
  it('closes on Escape', () => {
    const { root, button } = start();
    button.click();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(root.dataset.zoom).toBe('closed');
    expect(button.getAttribute('aria-pressed')).toBe('false');
    expect(button.getAttribute('aria-label')).toBe('Ampliar foto');
  });

  it('stays closed when Escape is pressed while closed', () => {
    const { root, button } = start();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(root.dataset.zoom).toBe('closed');
    expect(button.getAttribute('aria-pressed')).toBe('false');
  });

  it.each(['Enter', ' ', 'Esc', 'Tab', 'escape'])(
    'stays open on the key %p',
    (key) => {
      const { root, button } = start();
      button.click();
      document.dispatchEvent(new KeyboardEvent('keydown', { key }));
      expect(root.dataset.zoom).toBe('open');
    },
  );

  it('stays open when a control elsewhere is clicked', () => {
    const { root, button, elsewhere } = start();
    button.click();
    elsewhere.click();
    document.body.click();
    expect(root.dataset.zoom).toBe('open');
    expect(button.getAttribute('aria-pressed')).toBe('true');
  });

  it.each(['src', 'srcset'])(
    'closes when the photo changes its %s',
    async (name) => {
      const { root, button, photo } = start();
      button.click();
      photo.setAttribute(name, '/b.jpg');
      await Promise.resolve();
      await Promise.resolve();
      expect(root.dataset.zoom).toBe('closed');
      expect(button.getAttribute('aria-pressed')).toBe('false');
    },
  );

  it('stays open when another attribute of the photo changes', async () => {
    const { root, button, photo } = start();
    button.click();
    photo.setAttribute('alt', 'Otra');
    await Promise.resolve();
    await Promise.resolve();
    expect(root.dataset.zoom).toBe('open');
  });

  it('stops listening to Escape and to the photo after the returned function runs', async () => {
    const { root, button, photo, dispose } = start();
    button.click();
    dispose();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(root.dataset.zoom).toBe('open');
    photo.setAttribute('src', '/b.jpg');
    await Promise.resolve();
    await Promise.resolve();
    expect(root.dataset.zoom).toBe('open');
  });
});

describe('initPhotoZoom: a frame with several photos', () => {
  const slide = (src: string, current: string) =>
    `<div ${current}><div data-zoom-stage><img data-zoom-photo src="${src}" alt=""></div></div>`;
  const markup = `<div id="root" data-photo-zoom data-zoom="closed">
    ${slide('/a.jpg', '')}${slide('/b.jpg', 'data-current')}
    <button type="button" data-zoom-button data-label-in="Ampliar" data-label-out="Reducir"></button>
  </div>`;

  it('zooms the photo on screen, by the button and by a tap on it', () => {
    const { root, button } = start(markup);
    const stages = root.querySelectorAll<HTMLElement>('[data-zoom-stage]');
    button.click();
    expect([...stages].map((s) => s.style.transformOrigin)).toEqual([
      '',
      '50% 50%',
    ]);
    button.click();
    root.querySelectorAll<HTMLElement>('[data-zoom-photo]')[1]?.click();
    expect(root.dataset.zoom).toBe('open');
  });

  it('closes when another photo comes on screen', async () => {
    const { root, button } = start(markup);
    button.click();
    const [first, second] = root.querySelectorAll('#root > div');
    second?.removeAttribute('data-current');
    first?.setAttribute('data-current', '');
    await Promise.resolve();
    expect(root.dataset.zoom).toBe('closed');
  });
});

describe('initPhotoZoom: a frame it cannot wire', () => {
  const button =
    '<button type="button" data-zoom-button data-label-in="Ampliar" data-label-out="Reducir"></button>';
  const photo = '<img data-zoom-photo src="/a.jpg" alt="">';
  const stage = (inner: string) => `<div data-zoom-stage>${inner}</div>`;

  it.each([
    ['no button', stage(photo)],
    ['no photo', stage('') + button],
    ['no stage', photo + button],
    [
      'no label to close with',
      stage(photo) +
        '<button type="button" data-zoom-button data-label-in="Ampliar"></button>',
    ],
    [
      'no label to open with',
      stage(photo) +
        '<button type="button" data-zoom-button data-label-out="Reducir"></button>',
    ],
    [
      'an empty label',
      stage(photo) +
        '<button type="button" data-zoom-button data-label-in="" data-label-out="Reducir"></button>',
    ],
  ])('does nothing with %s', (_label, inner) => {
    document.body.innerHTML = `<div id="root" data-photo-zoom data-zoom="closed">${inner}</div>`;
    const root = document.getElementById('root') as HTMLElement;
    const dispose = initPhotoZoom(root);
    root.querySelector<HTMLElement>('[data-zoom-button]')?.click();
    root.querySelector<HTMLElement>('[data-zoom-photo]')?.click();
    expect(root.dataset.zoom).toBe('closed');
    expect(dispose()).toBeUndefined();
  });
});

describe('initPhotoZoom: real defaults', () => {
  it('reads the frame box from the element and listens on the page document', () => {
    document.body.innerHTML = `<div id="root" data-photo-zoom data-zoom="closed">
      <div data-zoom-stage><img data-zoom-photo src="/a.jpg" alt=""></div>
      <button type="button" data-zoom-button data-label-in="Ampliar" data-label-out="Reducir"></button>
    </div>`;
    const root = document.getElementById('root') as HTMLElement;
    const dispose = initPhotoZoom(root);
    root.querySelector<HTMLButtonElement>('[data-zoom-button]')?.click();
    expect(root.dataset.zoom).toBe('open');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(root.dataset.zoom).toBe('closed');
    dispose();
  });

  it('listens on the document it is given', () => {
    document.body.innerHTML = `<div id="root"><div data-zoom-stage><img data-zoom-photo src="/a.jpg" alt=""></div>
      <button type="button" data-zoom-button data-label-in="Ampliar" data-label-out="Reducir"></button></div>`;
    const root = document.getElementById('root') as HTMLElement;
    const other = document.implementation.createHTMLDocument('otro');
    const dispose = initPhotoZoom(root, other);
    root.querySelector<HTMLButtonElement>('[data-zoom-button]')?.click();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(root.dataset.zoom).toBe('open');
    other.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(root.dataset.zoom).toBe('closed');
    dispose();
  });
});
