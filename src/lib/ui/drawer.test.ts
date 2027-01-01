// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDrawer, focusableWithin, trapFocusTarget } from './drawer';

// Every test gets its own body class, so a drawer left over from an earlier test never reads as open.
let serial = 0;

interface Fixture {
  openClass: string;
  trigger: HTMLButtonElement;
  panel: HTMLElement;
  first: HTMLButtonElement;
  last: HTMLAnchorElement;
  backdrop: HTMLElement;
}

/** The page as the drawers see it: a trigger, a panel with two controls, and a backdrop. */
function setup(): Fixture {
  serial += 1;
  const openClass = `drawer-open-${serial}`;
  document.body.innerHTML = `
    <button id="trigger" type="button">Abrir</button>
    <div id="panel">
      <button id="first" type="button">Cerrar</button>
      <a id="last" href="/tienda/">Tienda</a>
    </div>
    <div id="backdrop"></div>`;
  const $ = <T extends HTMLElement>(id: string): T =>
    document.getElementById(id) as T;
  return {
    openClass,
    trigger: $<HTMLButtonElement>('trigger'),
    panel: $('panel'),
    first: $<HTMLButtonElement>('first'),
    last: $<HTMLAnchorElement>('last'),
    backdrop: $('backdrop'),
  };
}

function press(target: HTMLElement, key: string, shiftKey = false): boolean {
  return target.dispatchEvent(
    new KeyboardEvent('keydown', {
      key,
      shiftKey,
      bubbles: true,
      cancelable: true,
    }),
  );
}

afterEach(() => {
  document.body.className = '';
  document.body.innerHTML = '';
});

describe('focusableWithin', () => {
  it('lists the focusable elements in document order and leaves out the rest', () => {
    document.body.innerHTML = `
      <div id="root">
        <a id="link" href="/">Inicio</a>
        <a id="no-href">Sin enlace</a>
        <button id="button" type="button">Botón</button>
        <button id="disabled" type="button" disabled>Apagado</button>
        <input id="input" />
        <button id="skipped" type="button" tabindex="-1">Saltar</button>
        <div id="tabbable" tabindex="0">Foco</div>
        <div hidden><button id="in-hidden" type="button">Oculto</button></div>
        <div inert><button id="in-inert" type="button">Inerte</button></div>
      </div>`;
    const root = document.getElementById('root') as HTMLElement;
    expect(focusableWithin(root).map((el) => el.id)).toEqual([
      'link',
      'button',
      'input',
      'tabbable',
    ]);
  });

  it('leaves out an element the stylesheet does not display', () => {
    document.body.innerHTML =
      '<div id="root"><button id="shown" type="button">Mostrar</button><button id="styled-away" type="button">Oculto por estilo</button></div>';
    const root = document.getElementById('root') as HTMLElement;
    const styledAway = document.getElementById('styled-away') as HTMLElement;
    styledAway.checkVisibility = () => false;
    expect(focusableWithin(root).map((el) => el.id)).toEqual(['shown']);
  });

  it('keeps an element when the browser offers no visibility check for it', () => {
    document.body.innerHTML =
      '<div id="root"><button id="plain" type="button">Sin comprobación</button></div>';
    const root = document.getElementById('root') as HTMLElement;
    const plain = document.getElementById('plain') as HTMLElement;
    Reflect.set(plain, 'checkVisibility', undefined);
    expect(focusableWithin(root).map((el) => el.id)).toEqual(['plain']);
  });

  it('searches only inside the root it is given', () => {
    document.body.innerHTML =
      '<button id="outside">Fuera</button><div id="root"><button id="inside">Dentro</button></div>';
    const root = document.getElementById('root') as HTMLElement;
    expect(focusableWithin(root).map((el) => el.id)).toEqual(['inside']);
  });
});

describe('trapFocusTarget', () => {
  it.each<[number, number, boolean, number | null]>([
    [0, -1, false, null],
    [0, -1, true, null],
    [3, -1, false, 0],
    [3, -1, true, 2],
    [3, 0, false, null],
    [3, 1, false, null],
    [3, 2, false, 0],
    [3, 0, true, 2],
    [3, 1, true, null],
    [3, 2, true, null],
    [1, 0, false, 0],
    [1, 0, true, 0],
  ])(
    'with %i items, focus at %i, backwards %s, goes to %s',
    (count, current, backwards, expected) => {
      expect(trapFocusTarget(count, current, backwards)).toBe(expected);
    },
  );
});

describe('createDrawer', () => {
  it('starts closed: the panel is inert and the trigger says so', () => {
    const f = setup();
    createDrawer({
      panel: f.panel,
      trigger: f.trigger,
      openClass: f.openClass,
    });
    expect(f.panel.hasAttribute('inert')).toBe(true);
    expect(f.trigger.getAttribute('aria-expanded')).toBe('false');
    expect(f.panel.getAttribute('tabindex')).toBe('-1');
  });

  describe('the page behind the panel', () => {
    function page(): {
      header: HTMLElement;
      main: HTMLElement;
      script: HTMLElement;
    } {
      const header = document.createElement('header');
      const main = document.createElement('main');
      const script = document.createElement('script');
      document.body.prepend(header, main, script);
      return { header, main, script };
    }

    it('makes the rest of the page inert while open, but not the panel, the backdrop or scripts', () => {
      const f = setup();
      const behind = page();
      const drawer = createDrawer({
        panel: f.panel,
        backdrop: f.backdrop,
        trigger: f.trigger,
        openClass: f.openClass,
      });
      drawer.open();
      expect(behind.header.hasAttribute('inert')).toBe(true);
      expect(behind.main.hasAttribute('inert')).toBe(true);
      expect(f.trigger.hasAttribute('inert')).toBe(true);
      expect(behind.script.hasAttribute('inert')).toBe(false);
      expect(f.panel.hasAttribute('inert')).toBe(false);
      expect(f.backdrop.hasAttribute('inert')).toBe(false);
    });

    it('gives the page back on close, and focus returns to the trigger', () => {
      const f = setup();
      const behind = page();
      const drawer = createDrawer({
        panel: f.panel,
        backdrop: f.backdrop,
        trigger: f.trigger,
        openClass: f.openClass,
      });
      drawer.open();
      drawer.close();
      expect(behind.header.hasAttribute('inert')).toBe(false);
      expect(behind.main.hasAttribute('inert')).toBe(false);
      expect(f.trigger.hasAttribute('inert')).toBe(false);
      expect(document.activeElement).toBe(f.trigger);
    });

    it('closes on a click of the backdrop while the page is inert', () => {
      const f = setup();
      const behind = page();
      const drawer = createDrawer({
        panel: f.panel,
        backdrop: f.backdrop,
        trigger: f.trigger,
        openClass: f.openClass,
      });
      drawer.open();
      f.backdrop.click();
      expect(drawer.isOpen()).toBe(false);
      expect(behind.main.hasAttribute('inert')).toBe(false);
    });

    it('leaves alone a part that was inert before, and gives back only what it made inert', () => {
      const f = setup();
      const behind = page();
      behind.main.setAttribute('inert', '');
      const drawer = createDrawer({
        panel: f.panel,
        trigger: f.trigger,
        openClass: f.openClass,
      });
      drawer.open();
      drawer.close();
      expect(behind.main.hasAttribute('inert')).toBe(true);
      expect(behind.header.hasAttribute('inert')).toBe(false);
    });

    it('does not make inert a part that holds the panel or the backdrop', () => {
      const f = setup();
      const wrapper = document.createElement('div');
      wrapper.append(f.panel);
      const shell = document.createElement('div');
      shell.append(f.backdrop);
      document.body.append(wrapper, shell);
      const drawer = createDrawer({
        panel: f.panel,
        backdrop: f.backdrop,
        openClass: f.openClass,
      });
      drawer.open();
      expect(wrapper.hasAttribute('inert')).toBe(false);
      expect(shell.hasAttribute('inert')).toBe(false);
    });

    it('leaves alone a part of the body that is not an HTML element, such as an SVG sprite', () => {
      const f = setup();
      const behind = page();
      const sprite = document.createElementNS(
        'http://www.w3.org/2000/svg',
        'svg',
      );
      document.body.append(sprite);
      const drawer = createDrawer({
        panel: f.panel,
        backdrop: f.backdrop,
        trigger: f.trigger,
        openClass: f.openClass,
      });
      drawer.open();
      expect(drawer.isOpen()).toBe(true);
      expect(sprite.hasAttribute('inert')).toBe(false);
      expect(behind.main.hasAttribute('inert')).toBe(true);
      drawer.close();
      expect(drawer.isOpen()).toBe(false);
      expect(sprite.hasAttribute('inert')).toBe(false);
      expect(behind.main.hasAttribute('inert')).toBe(false);
    });

    it('gives back only what each opening made inert', () => {
      const f = setup();
      const behind = page();
      const drawer = createDrawer({ panel: f.panel, openClass: f.openClass });
      drawer.open();
      drawer.close();
      behind.main.setAttribute('inert', '');
      drawer.open();
      drawer.close();
      expect(behind.main.hasAttribute('inert')).toBe(true);
    });

    it('does nothing to the page when opened twice, and closing twice gives nothing extra back', () => {
      const f = setup();
      const behind = page();
      const drawer = createDrawer({ panel: f.panel, openClass: f.openClass });
      drawer.open();
      drawer.open();
      drawer.close();
      drawer.close();
      expect(behind.main.hasAttribute('inert')).toBe(false);
    });
  });

  it('keeps a tabindex the panel already has', () => {
    const f = setup();
    f.panel.setAttribute('tabindex', '0');
    createDrawer({
      panel: f.panel,
      trigger: f.trigger,
      openClass: f.openClass,
    });
    expect(f.panel.getAttribute('tabindex')).toBe('0');
  });

  it('opens on a click of the trigger and moves focus to the first control', () => {
    const f = setup();
    const drawer = createDrawer({
      panel: f.panel,
      trigger: f.trigger,
      openClass: f.openClass,
    });
    f.trigger.click();
    expect(drawer.isOpen()).toBe(true);
    expect(document.body.classList.contains(f.openClass)).toBe(true);
    expect(f.panel.hasAttribute('inert')).toBe(false);
    expect(f.trigger.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(f.first);
  });

  it('focuses the panel itself when it has no control', () => {
    const f = setup();
    f.panel.innerHTML = '<p>Sin botones</p>';
    createDrawer({
      panel: f.panel,
      trigger: f.trigger,
      openClass: f.openClass,
    }).open();
    expect(document.activeElement).toBe(f.panel);
  });

  it('focuses the initial control when given', () => {
    const f = setup();
    createDrawer({
      panel: f.panel,
      trigger: f.trigger,
      openClass: f.openClass,
      initialFocus: f.last,
    }).open();
    expect(document.activeElement).toBe(f.last);
  });

  it('falls back to the first focusable control when initialFocus is not given', () => {
    const f = setup();
    createDrawer({
      panel: f.panel,
      trigger: f.trigger,
      openClass: f.openClass,
    }).open();
    expect(document.activeElement).toBe(f.first);
  });

  it('closes on Escape and returns focus to the trigger', () => {
    const f = setup();
    const drawer = createDrawer({
      panel: f.panel,
      trigger: f.trigger,
      openClass: f.openClass,
    });
    drawer.open();
    const notPrevented = press(f.first, 'Escape');
    expect(notPrevented).toBe(false);
    expect(drawer.isOpen()).toBe(false);
    expect(f.panel.hasAttribute('inert')).toBe(true);
    expect(f.panel.getAttribute('inert')).toBe('');
    expect(f.trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(f.trigger);
  });

  it('ignores Escape while closed', () => {
    const f = setup();
    createDrawer({
      panel: f.panel,
      trigger: f.trigger,
      openClass: f.openClass,
    });
    f.trigger.focus();
    expect(press(f.trigger, 'Escape')).toBe(true);
    expect(document.activeElement).toBe(f.trigger);
  });

  it('does nothing on close while closed: focus stays where it is', () => {
    const f = setup();
    const drawer = createDrawer({
      panel: f.panel,
      trigger: f.trigger,
      openClass: f.openClass,
    });
    const elsewhere = document.createElement('button');
    document.body.append(elsewhere);
    elsewhere.focus();
    drawer.close();
    expect(document.activeElement).toBe(elsewhere);
    expect(f.panel.hasAttribute('inert')).toBe(true);
    expect(f.trigger.getAttribute('aria-expanded')).toBe('false');
  });

  it('closes without error when no HTML element had focus before opening', () => {
    const f = setup();
    const drawer = createDrawer({ panel: f.panel, openClass: f.openClass });
    const activeElement = vi
      .spyOn(document, 'activeElement', 'get')
      .mockReturnValue(null);
    drawer.open();
    activeElement.mockRestore();
    expect(() => drawer.close()).not.toThrow();
    expect(drawer.isOpen()).toBe(false);
    expect(f.panel.hasAttribute('inert')).toBe(true);
  });

  it('closes on a click of the backdrop', () => {
    const f = setup();
    const drawer = createDrawer({
      panel: f.panel,
      backdrop: f.backdrop,
      trigger: f.trigger,
      openClass: f.openClass,
    });
    drawer.open();
    f.backdrop.click();
    expect(drawer.isOpen()).toBe(false);
    expect(document.activeElement).toBe(f.trigger);
  });

  it('reveals the panel without moving focus, making the page inert, or letting the backdrop catch taps', () => {
    const f = setup();
    f.first.focus();
    const drawer = createDrawer({
      panel: f.panel,
      backdrop: f.backdrop,
      trigger: f.trigger,
      openClass: f.openClass,
    });
    drawer.reveal(true);
    expect(drawer.isOpen()).toBe(true);
    expect(f.panel.hasAttribute('inert')).toBe(false);
    expect(f.trigger.hasAttribute('inert')).toBe(false);
    expect(f.backdrop.style.pointerEvents).toBe('none');
    expect(press(f.last, 'Tab')).toBe(true);
    expect(document.activeElement).toBe(f.first);
    drawer.reveal(false);
    expect(drawer.isOpen()).toBe(false);
    expect(f.panel.hasAttribute('inert')).toBe(true);
    expect(document.activeElement).toBe(f.first);
  });

  it('wraps Tab from the last control to the first', () => {
    const f = setup();
    createDrawer({
      panel: f.panel,
      trigger: f.trigger,
      openClass: f.openClass,
    }).open();
    f.last.focus();
    expect(press(f.last, 'Tab')).toBe(false);
    expect(document.activeElement).toBe(f.first);
  });

  it('wraps Shift+Tab from the first control to the last', () => {
    const f = setup();
    createDrawer({
      panel: f.panel,
      trigger: f.trigger,
      openClass: f.openClass,
    }).open();
    expect(document.activeElement).toBe(f.first);
    expect(press(f.first, 'Tab', true)).toBe(false);
    expect(document.activeElement).toBe(f.last);
  });

  it('ignores keys other than Tab and Escape while open', () => {
    const f = setup();
    createDrawer({
      panel: f.panel,
      trigger: f.trigger,
      openClass: f.openClass,
    }).open();
    f.last.focus();
    expect(press(f.last, 'Enter')).toBe(true);
    expect(document.activeElement).toBe(f.last);
  });

  it('keeps Tab in an empty panel by holding focus on the panel', () => {
    const f = setup();
    f.panel.innerHTML = '<p>Sin botones</p>';
    createDrawer({
      panel: f.panel,
      trigger: f.trigger,
      openClass: f.openClass,
    }).open();
    expect(document.activeElement).toBe(f.panel);
    f.trigger.focus();
    expect(press(f.trigger, 'Tab')).toBe(false);
    expect(document.activeElement).toBe(f.panel);
  });

  it('lets Tab move on by itself between two controls inside the panel', () => {
    const f = setup();
    createDrawer({
      panel: f.panel,
      trigger: f.trigger,
      openClass: f.openClass,
    }).open();
    expect(press(f.first, 'Tab')).toBe(true);
    expect(document.activeElement).toBe(f.first);
  });

  it('brings focus back into the panel on Tab from outside it', () => {
    const f = setup();
    createDrawer({
      panel: f.panel,
      trigger: f.trigger,
      openClass: f.openClass,
    }).open();
    // A browser without inert support leaves the page focusable: the key handler still holds Tab in the panel.
    f.trigger.removeAttribute('inert');
    f.trigger.focus();
    expect(press(f.trigger, 'Tab')).toBe(false);
    expect(document.activeElement).toBe(f.first);
  });

  it('returns focus to the element focused before opening when there is no trigger', () => {
    const f = setup();
    const origin = document.createElement('button');
    document.body.append(origin);
    const drawer = createDrawer({ panel: f.panel, openClass: f.openClass });
    origin.focus();
    drawer.open();
    expect(document.activeElement).toBe(f.first);
    drawer.close();
    expect(document.activeElement).toBe(origin);
  });

  it('keeps the first focus origin when opened twice', () => {
    const f = setup();
    const origin = document.createElement('button');
    document.body.append(origin);
    const drawer = createDrawer({ panel: f.panel, openClass: f.openClass });
    origin.focus();
    drawer.open();
    drawer.open();
    drawer.close();
    expect(document.activeElement).toBe(origin);
  });

  it('uses the real document and body when only the panel and class are given', () => {
    const f = setup();
    const drawer = createDrawer({ panel: f.panel, openClass: f.openClass });
    drawer.open();
    expect(drawer.isOpen()).toBe(true);
    expect(document.body.classList.contains(f.openClass)).toBe(true);
    drawer.close();
    expect(document.body.classList.contains(f.openClass)).toBe(false);
  });
});

/** A page event as the browser sends it; `persisted` is true when the page comes back from the back/forward cache. */
function pageEvent(type: 'pagehide' | 'pageshow', persisted = false): void {
  const event = new Event(type);
  Object.defineProperty(event, 'persisted', { value: persisted });
  window.dispatchEvent(event);
}

describe('createDrawer: leaving the page for the back/forward cache', () => {
  it('closes on pagehide, so the stored page is closed, and gives the page back', () => {
    const f = setup();
    const main = document.createElement('main');
    document.body.prepend(main);
    const drawer = createDrawer({
      panel: f.panel,
      backdrop: f.backdrop,
      trigger: f.trigger,
      openClass: f.openClass,
      closeOnLeave: true,
    });
    drawer.open();
    expect(f.trigger.hasAttribute('inert')).toBe(true);
    pageEvent('pagehide');
    expect(drawer.isOpen()).toBe(false);
    expect(document.body.classList.contains(f.openClass)).toBe(false);
    expect(f.panel.getAttribute('inert')).toBe('');
    expect(f.trigger.getAttribute('aria-expanded')).toBe('false');
    expect(f.trigger.hasAttribute('inert')).toBe(false);
    expect(main.hasAttribute('inert')).toBe(false);
  });

  it('closes on a pageshow that comes back from the cache', () => {
    const f = setup();
    const drawer = createDrawer({
      panel: f.panel,
      trigger: f.trigger,
      openClass: f.openClass,
      closeOnLeave: true,
    });
    drawer.open();
    pageEvent('pageshow', true);
    expect(drawer.isOpen()).toBe(false);
    expect(f.panel.getAttribute('inert')).toBe('');
  });

  it('leaves the drawer open on a pageshow of a page that was loaded again', () => {
    const f = setup();
    const drawer = createDrawer({
      panel: f.panel,
      trigger: f.trigger,
      openClass: f.openClass,
      closeOnLeave: true,
    });
    drawer.open();
    pageEvent('pageshow', false);
    expect(drawer.isOpen()).toBe(true);
    expect(f.panel.hasAttribute('inert')).toBe(false);
  });

  it('does not move focus when it closes: focus stays on the control it was on, not on the trigger', () => {
    const f = setup();
    const drawer = createDrawer({
      panel: f.panel,
      trigger: f.trigger,
      openClass: f.openClass,
      closeOnLeave: true,
    });
    drawer.open();
    expect(document.activeElement).toBe(f.first);
    pageEvent('pagehide');
    expect(document.activeElement).toBe(f.first);
    drawer.open();
    f.last.focus();
    pageEvent('pageshow', true);
    expect(drawer.isOpen()).toBe(false);
    expect(document.activeElement).toBe(f.last);
  });

  it('switches the transitions off while the closed state is applied, then gives them back as they were', () => {
    const f = setup();
    f.panel.style.transition = 'translate 300ms';
    const drawer = createDrawer({
      panel: f.panel,
      backdrop: f.backdrop,
      trigger: f.trigger,
      openClass: f.openClass,
      closeOnLeave: true,
    });
    drawer.open();
    const seen: string[] = [];
    vi.spyOn(f.panel, 'getBoundingClientRect').mockImplementation(() => {
      seen.push(f.panel.style.transition, f.backdrop.style.transition);
      return {} as DOMRect;
    });
    pageEvent('pagehide');
    expect(drawer.isOpen()).toBe(false);
    expect(seen).toEqual(['none', 'none']);
    expect(f.panel.style.transition).toBe('translate 300ms');
    expect(f.backdrop.style.transition).toBe('');
  });

  it('does nothing on a leave while it is closed', () => {
    const f = setup();
    const drawer = createDrawer({
      panel: f.panel,
      trigger: f.trigger,
      openClass: f.openClass,
      closeOnLeave: true,
    });
    const elsewhere = document.createElement('button');
    document.body.append(elsewhere);
    elsewhere.focus();
    pageEvent('pagehide');
    pageEvent('pageshow', true);
    expect(drawer.isOpen()).toBe(false);
    expect(document.activeElement).toBe(elsewhere);
    expect(f.trigger.getAttribute('aria-expanded')).toBe('false');
  });

  it.each<[string, boolean | undefined]>([
    ['not given', undefined],
    ['false', false],
  ])(
    'keeps the drawer open through a leave when closeOnLeave is %s, as the cart does',
    (_label, closeOnLeave) => {
      const f = setup();
      const drawer = createDrawer({
        panel: f.panel,
        trigger: f.trigger,
        openClass: f.openClass,
        closeOnLeave,
      });
      drawer.open();
      pageEvent('pagehide');
      pageEvent('pageshow', true);
      expect(drawer.isOpen()).toBe(true);
      expect(f.panel.hasAttribute('inert')).toBe(false);
      expect(document.activeElement).toBe(f.first);
    },
  );
});
