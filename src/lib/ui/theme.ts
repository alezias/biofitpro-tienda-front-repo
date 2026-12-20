/**
 * The site theme: light by default, dark only after the visitor picks it. The choice is kept in
 * localStorage under THEME_KEY. The operating system's color scheme is never read. The inline
 * script in the head of Layout.astro (THEME_RESTORE_SCRIPT) restores the choice before first paint
 * and does the same read as readTheme(), so the two must change together.
 */

export const THEME_KEY = 'biofitpro-theme';

/**
 * The inline script in the head of the page. It puts the stored theme on the document before the
 * first paint, so a visitor who chose dark never sees a light flash. It makes the same read as
 * readTheme(): only the exact value "dark" selects dark, and a storage that throws leaves light.
 */
export const THEME_RESTORE_SCRIPT = `try{if(localStorage.getItem('${THEME_KEY}')==='dark')document.documentElement.classList.add('dark')}catch(e){}`;

export type Theme = 'light' | 'dark';

/** The part of localStorage the theme uses, so a test can pass a fake. */
export interface ThemeStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** localStorage when the browser gives it, otherwise null (some privacy modes throw on access). */
function browserStorage(): ThemeStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** The stored theme. Only the exact value "dark" selects dark; anything else, or no storage, is light. */
export function readTheme(
  storage: ThemeStorage | null = browserStorage(),
): Theme {
  try {
    return storage?.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

/** Keeps the choice for the next visit. A storage that refuses the write leaves the theme for this page only. */
export function saveTheme(
  theme: Theme,
  storage: ThemeStorage | null = browserStorage(),
): void {
  try {
    storage?.setItem(THEME_KEY, theme);
  } catch {
    // The page still switches; only the memory of the choice is lost.
  }
}

/** Puts the theme on the root element: the `dark` class selects the dark tokens in the stylesheet. */
export function applyTheme(
  theme: Theme,
  root: HTMLElement = document.documentElement,
): void {
  root.classList.toggle('dark', theme === 'dark');
}

/** The theme the page shows now, read from the root element's class. */
export function currentTheme(
  root: HTMLElement = document.documentElement,
): Theme {
  return root.classList.contains('dark') ? 'dark' : 'light';
}

export function nextTheme(theme: Theme): Theme {
  return theme === 'dark' ? 'light' : 'dark';
}

/**
 * Shows the icon of the action and names it. The sun shows while dark (the action is light), the
 * moon while light. The label comes from the button's data-label-light and data-label-dark
 * attributes; a button without one keeps the label it has.
 */
export function syncThemeToggle(button: HTMLElement, theme: Theme): void {
  const dark = theme === 'dark';
  button.querySelector('[data-icon-moon]')?.classList.toggle('hidden', dark);
  button.querySelector('[data-icon-sun]')?.classList.toggle('hidden', !dark);
  const label = dark ? button.dataset.labelLight : button.dataset.labelDark;
  if (label) button.setAttribute('aria-label', label);
}

/**
 * Makes each button switch the theme on click, saves the choice and updates every toggle on the
 * page. The header and the nav drawer each have one, so both are passed in together.
 */
export function bindThemeToggles(
  buttons: Iterable<HTMLElement>,
  root: HTMLElement = document.documentElement,
  storage: ThemeStorage | null = browserStorage(),
): void {
  const all = [...buttons];
  const sync = (): void => {
    const theme = currentTheme(root);
    for (const button of all) syncThemeToggle(button, theme);
  };
  for (const button of all) {
    button.addEventListener('click', () => {
      const next = nextTheme(currentTheme(root));
      applyTheme(next, root);
      saveTheme(next, storage);
      sync();
    });
  }
  sync();
}
