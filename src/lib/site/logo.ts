import type { ImageMetadata } from 'astro';

/** The image modules that a glob of the logo's file finds, as `import.meta.glob` returns them. */
type LogoModules = Record<string, { default: ImageMetadata }>;

/** The dark-mode logo of the modules found: the one picture, or none when the store has no such file. */
export function darkLogoIn(modules: LogoModules): ImageMetadata | undefined {
  return Object.values(modules)[0]?.default;
}

/**
 * The store's dark-mode logo, `src/assets/site/logo-dark.png`, when the store has one. A store without it
 * shows its one logo in both themes. Madrugal's picture is in its demo/ folder.
 */
export const DARK_LOGO = darkLogoIn(
  import.meta.glob<{ default: ImageMetadata }>(
    '../../assets/site/logo-dark.png',
    { eager: true },
  ),
);
