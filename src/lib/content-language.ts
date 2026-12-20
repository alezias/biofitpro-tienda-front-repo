/**
 * The language of the field labels and help, and of the messages an editor sees (CMS_LANGUAGE).
 * Server only: src/content.config.ts reads it once and gives it to the schemas. Nothing else may
 * import this file (a dependency-cruiser rule says so), so the setting never reaches a browser bundle.
 *
 * Like the other build settings, it comes from `process.env` (a CLI variable, or a tool that bundles the
 * content config on its own, such as a CMS) or from `import.meta.env` (Astro and Vite read `.env`).
 */
import { DEFAULT_LANGUAGE, LANGUAGES, type Language } from './content-text';

/** The raw CMS_LANGUAGE, from process.env first and then from import.meta.env. The two sources are parameters so a test can give each one alone. */
export function rawValue(
  // Through globalThis: the template has no Node type definitions, and browsers have no process.
  processEnv: Record<string, string | undefined> | undefined = (
    globalThis as { process?: { env: Record<string, string | undefined> } }
  ).process?.env,
  metaEnv: Partial<ImportMetaEnv> | undefined = import.meta.env,
): string | undefined {
  return processEnv?.CMS_LANGUAGE || metaEnv?.CMS_LANGUAGE;
}

/**
 * CMS_LANGUAGE: `es` (the default, also when unset or empty) or `en`. Any other value stops the build,
 * so a typo does not silently give the other language.
 */
export function contentLanguage(
  value: string | undefined = rawValue(),
): Language {
  if (value === undefined || value === '') return DEFAULT_LANGUAGE;
  const language = LANGUAGES.find((candidate) => candidate === value);
  if (language === undefined) {
    throw new Error(`Unknown CMS_LANGUAGE "${value}": use es or en.`);
  }
  return language;
}
