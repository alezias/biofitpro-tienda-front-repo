/**
 * Labels and help for the fields an editor sees in the CMS, in the two languages the store keeps.
 * Each field carries both next to it; the language picked at build time (./content-language.ts)
 * decides which one the schema holds, so switching back is a setting, not a rewrite.
 *
 * - Spanish is complete: a label (the schema `title`, which the CMS shows as the field name) and
 *   the help (the schema description, which the CMS shows under the field). Both are required.
 * - English is the help alone, which is the text the schema always carried, and optionally a label.
 *   Without an English label the schema has no title, and the CMS shows its own default name.
 *
 * This module has no side effects and reads no environment, so it is safe anywhere.
 */
import type { z } from 'astro/zod';

export const LANGUAGES = ['es', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];

/** The language when nothing is set: the store's editors write Spanish. */
export const DEFAULT_LANGUAGE: Language = 'es';

/** The label and the help of a field. */
type LabelAndHelp = readonly [title: string, help: string];

/** Spanish text of a field: label and help, both required. English: the help, or label and help. */
export interface FieldText {
  readonly es: LabelAndHelp;
  readonly en: string | LabelAndHelp;
}

/** What goes into a schema's metadata: the label (when there is one) and the help. */
export type FieldMeta = {
  title?: string;
  description: string;
};

/** The label and help of a field in one language. English without a label gives no `title` key. */
export function fieldMeta(text: FieldText, language: Language): FieldMeta {
  const chosen = text[language];
  if (typeof chosen === 'string') return { description: chosen };
  const [title, description] = chosen;
  return { title, description };
}

/** Puts a field's label and help, in the language it was made for, on a schema. */
export type Labeler = <S extends z.ZodType>(schema: S, text: FieldText) => S;

export function labeler(language: Language): Labeler {
  return (schema, text) => schema.meta(fieldMeta(text, language));
}

/**
 * Names one item of a list, in the language it was made for. The CMS form uses the name on the list's add
 * button ("Añadir foto"). It is for an item with no label of its own; a labelled one is named by its label.
 */
export function namer(language: Language) {
  return <S extends z.ZodType>(item: S, names: Record<Language, string>): S =>
    item.meta({ title: names[language] });
}
