// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { THEME_KEY } from '../store-names';
import {
  applyTheme,
  bindThemeToggles,
  currentTheme,
  nextTheme,
  readTheme,
  saveTheme,
  syncThemeToggle,
  THEME_RESTORE_SCRIPT,
  type Theme,
  type ThemeStorage,
} from './theme';

function fakeStorage(initial: Record<string, string> = {}): ThemeStorage & {
  data: Map<string, string>;
} {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

function makeRoot(classes: string[] = []): HTMLElement {
  const root = document.createElement('html');
  root.className = classes.join(' ');
  return root;
}

/** A toggle as the components render it: a moon and a sun icon, and the two labels. */
function makeToggle(
  label: { light?: string; dark?: string } = {},
): HTMLElement {
  const button = document.createElement('button');
  button.setAttribute('aria-label', 'Activar modo oscuro');
  if (label.light !== undefined) button.dataset.labelLight = label.light;
  if (label.dark !== undefined) button.dataset.labelDark = label.dark;
  button.innerHTML =
    '<svg data-icon-moon></svg><svg data-icon-sun class="hidden"></svg>';
  return button;
}

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
  document.documentElement.className = '';
});

describe('readTheme', () => {
  it('is light when nothing is stored', () => {
    expect(readTheme(fakeStorage())).toBe('light');
  });

  it('is dark only for the exact stored value', () => {
    expect(readTheme(fakeStorage({ [THEME_KEY]: 'dark' }))).toBe('dark');
  });

  it.each(['light', 'DARK', ' dark', 'system', ''])(
    'treats the stored value %j as light',
    (stored) => {
      expect(readTheme(fakeStorage({ [THEME_KEY]: stored }))).toBe('light');
    },
  );

  it('is light when there is no storage at all', () => {
    expect(readTheme(null)).toBe('light');
  });

  it('is light when the storage refuses to read', () => {
    const refusing: ThemeStorage = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => undefined,
    };
    expect(readTheme(refusing)).toBe('light');
  });

  it('ignores the operating system preference', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    expect(readTheme(fakeStorage())).toBe('light');
  });

  it('reads localStorage when no storage is given', () => {
    localStorage.setItem(THEME_KEY, 'dark');
    expect(readTheme()).toBe('dark');
  });
});

describe('saveTheme', () => {
  it('writes the theme under the theme key', () => {
    const storage = fakeStorage();
    saveTheme('dark', storage);
    expect(storage.data.get(THEME_KEY)).toBe('dark');
  });

  it('does not throw when the storage refuses to write', () => {
    const refusing: ThemeStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('full');
      },
    };
    expect(() => saveTheme('light', refusing)).not.toThrow();
  });

  it('writes to localStorage when no storage is given', () => {
    saveTheme('dark');
    expect(localStorage.getItem(THEME_KEY)).toBe('dark');
  });
});

describe('applyTheme and currentTheme', () => {
  it('adds the dark class for dark and removes it for light', () => {
    const root = makeRoot();
    applyTheme('dark', root);
    expect(root.classList.contains('dark')).toBe(true);
    expect(currentTheme(root)).toBe('dark');
    applyTheme('light', root);
    expect(root.classList.contains('dark')).toBe(false);
    expect(currentTheme(root)).toBe('light');
  });

  it('keeps other classes on the root element', () => {
    const root = makeRoot(['antialiased']);
    applyTheme('dark', root);
    expect(root.className).toBe('antialiased dark');
  });

  it('uses the document root when none is given', () => {
    applyTheme('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(currentTheme()).toBe('dark');
  });
});

describe('nextTheme', () => {
  it.each<[Theme, Theme]>([
    ['light', 'dark'],
    ['dark', 'light'],
  ])('turns %s into %s', (theme, expected) => {
    expect(nextTheme(theme)).toBe(expected);
  });
});

describe('syncThemeToggle', () => {
  it('shows the sun and the light-mode label while dark', () => {
    const button = makeToggle({
      light: 'Activar modo claro',
      dark: 'Activar modo oscuro',
    });
    syncThemeToggle(button, 'dark');
    expect(
      button.querySelector('[data-icon-moon]')?.classList.contains('hidden'),
    ).toBe(true);
    expect(
      button.querySelector('[data-icon-sun]')?.classList.contains('hidden'),
    ).toBe(false);
    expect(button.getAttribute('aria-label')).toBe('Activar modo claro');
  });

  it('shows the moon and the dark-mode label while light', () => {
    const button = makeToggle({
      light: 'Activar modo claro',
      dark: 'Activar modo oscuro',
    });
    syncThemeToggle(button, 'light');
    expect(
      button.querySelector('[data-icon-moon]')?.classList.contains('hidden'),
    ).toBe(false);
    expect(
      button.querySelector('[data-icon-sun]')?.classList.contains('hidden'),
    ).toBe(true);
    expect(button.getAttribute('aria-label')).toBe('Activar modo oscuro');
  });

  it('keeps the current label when the button has none for that state', () => {
    const button = makeToggle({ light: 'Activar modo claro' });
    syncThemeToggle(button, 'light');
    expect(button.getAttribute('aria-label')).toBe('Activar modo oscuro');
  });

  it.each([
    ['only the sun', '<svg data-icon-sun></svg>'],
    ['only the moon', '<svg data-icon-moon></svg>'],
    ['no icon', ''],
  ])(
    'does not need both icons: a button with %s still gets its label',
    (_name, icons) => {
      const button = document.createElement('button');
      button.innerHTML = icons;
      button.dataset.labelLight = 'Activar modo claro';
      button.dataset.labelDark = 'Activar modo oscuro';
      expect(() => syncThemeToggle(button, 'dark')).not.toThrow();
      expect(button.getAttribute('aria-label')).toBe('Activar modo claro');
    },
  );
});

describe('bindThemeToggles', () => {
  it('switches every toggle on click, saves the choice and updates them all', () => {
    const root = makeRoot();
    const storage = fakeStorage();
    const header = makeToggle({
      light: 'Activar modo claro',
      dark: 'Activar modo oscuro',
    });
    const drawer = makeToggle({
      light: 'Activar modo claro',
      dark: 'Activar modo oscuro',
    });
    bindThemeToggles([header, drawer], root, storage);

    header.click();
    expect(root.classList.contains('dark')).toBe(true);
    expect(storage.data.get(THEME_KEY)).toBe('dark');
    expect(header.getAttribute('aria-label')).toBe('Activar modo claro');
    expect(drawer.getAttribute('aria-label')).toBe('Activar modo claro');
    expect(
      drawer.querySelector('[data-icon-sun]')?.classList.contains('hidden'),
    ).toBe(false);

    drawer.click();
    expect(root.classList.contains('dark')).toBe(false);
    expect(storage.data.get(THEME_KEY)).toBe('light');
    expect(header.getAttribute('aria-label')).toBe('Activar modo oscuro');
  });

  it('shows the stored theme on start', () => {
    const root = makeRoot();
    const button = makeToggle({
      light: 'Activar modo claro',
      dark: 'Activar modo oscuro',
    });
    applyTheme('dark', root);
    bindThemeToggles([button], root, fakeStorage());
    expect(button.getAttribute('aria-label')).toBe('Activar modo claro');
    expect(
      button.querySelector('[data-icon-moon]')?.classList.contains('hidden'),
    ).toBe(true);
  });

  it('uses the document root and localStorage when no root or storage is given', () => {
    const button = makeToggle({
      light: 'Activar modo claro',
      dark: 'Activar modo oscuro',
    });
    bindThemeToggles([button]);
    button.click();
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem(THEME_KEY)).toBe('dark');
  });
});

describe('THEME_RESTORE_SCRIPT', () => {
  const run = (): void => {
    new Function(THEME_RESTORE_SCRIPT)();
  };

  it('puts the dark class on the document when the stored theme is dark', () => {
    localStorage.setItem(THEME_KEY, 'dark');
    run();
    expect(document.documentElement.className).toBe('dark');
  });

  it.each(['light', 'DARK', ' dark', ''])(
    'leaves the document light for the stored value %j',
    (stored) => {
      localStorage.setItem(THEME_KEY, stored);
      run();
      expect(document.documentElement.className).toBe('');
    },
  );

  it('leaves the document light when nothing is stored', () => {
    run();
    expect(document.documentElement.className).toBe('');
  });

  it('reads the key readTheme() reads, so a stored dark theme in another key does nothing', () => {
    localStorage.setItem('another-theme', 'dark');
    run();
    expect(document.documentElement.className).toBe('');
  });

  it('does not throw when the storage refuses the read', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(run).not.toThrow();
    expect(document.documentElement.className).toBe('');
  });
});
