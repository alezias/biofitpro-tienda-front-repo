/**
 * Names of the icons a category can show (the `icon` field of a category). Each name needs an
 * SVG with the same name in src/components/icons/. The list stays here, not with the components,
 * so the content schema can check a name without importing UI code.
 */
export const ICON_NAMES = [
  'dumbbell', // Proteínas
  'bolt', // Creatinas
  'flame', // Pérdida de Peso
  'curves', // Volumen y Curvas
  'capsule', // Suplementos y Vitaminas
  'heart', // Cuidado Femenino
  'shield', // Potencia Masculina
  'smile', // Vitaminas para Niños
  'leaf', // Default, for every other category
] as const;

export type IconName = (typeof ICON_NAMES)[number];
