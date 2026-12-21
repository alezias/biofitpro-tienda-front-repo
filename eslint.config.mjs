// ESLint here lints the .astro files and nothing else. Biome reads only the script (frontmatter)
// of an .astro file; it does not check the template markup. eslint-plugin-astro does, including
// the accessibility rules. Biome owns every .ts, .js and .css file, so no JS or TS rule set is
// loaded here: the two tools never report the same problem twice.
import astro from 'eslint-plugin-astro';

export default [
  { ignores: ['dist/', '.astro/', '.wrangler/', 'node_modules/', 'internal/'] },
  ...astro.configs['flat/recommended'],
  ...astro.configs['flat/jsx-a11y-recommended'],
];
