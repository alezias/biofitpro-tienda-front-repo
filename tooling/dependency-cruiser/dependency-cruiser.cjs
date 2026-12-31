// Module-graph rules (`npm run depcruise`, a gate of `npm run check` and of the pre-commit hook). The generic rules
// below hold for every project. Add the project's own layer rules as the architecture settles (PLAYBOOK stage 2):
// each one names a boundary the design relies on and says why. Patterns from earlier projects:
//   - a browser-shipped folder stays browser-safe: no node: builtins, no server modules;
//   - a contract or shared-types folder is a leaf: it imports no other part of the app;
//   - a risky capability (child_process, fs writes, a framework's server API) is allowed in one folder only;
//   - a package that is imported for types only uses `import type` (dependencyTypesNot: ['type-only']).
const SRC = '^src/';
const TESTS = '(\\.test\\.tsx?$|/test/|/tests/)';

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      comment:
        'Import cycles, type-only imports included (tsPreCompilationDeps).',
      from: {},
      to: { circular: true },
    },
    {
      name: 'no-test-in-production',
      comment: 'Production code must not import tests, helpers or fixtures.',
      severity: 'error',
      from: { path: SRC, pathNot: TESTS },
      to: { path: TESTS },
    },
    {
      name: 'no-orphans',
      comment:
        'Reports only; Knip gates dead code. Entry files loaded by path or by the framework look orphaned.',
      severity: 'warn',
      from: {
        orphan: true,
        pathNot: [
          '(^|/)\\.[^/]+\\.(c|m)?js$',
          '\\.d\\.ts$',
          '(^|/)tsconfig\\.json$',
          'vitest[^/]*\\.config\\.ts$',
          // Astro loads pages, layouts reached only from pages, and the content config by convention.
          '^src/pages/',
          '^src/content\\.config\\.ts$',
          '^src/middleware\\.ts$',
        ],
      },
      to: {},
    },
    {
      name: 'not-to-unresolvable',
      comment: 'virtual: and astro: specifiers are not packages.',
      severity: 'error',
      from: {},
      to: { couldNotResolve: true, pathNot: ['^virtual:', '^astro:'] },
    },
    {
      name: 'lib-not-to-ui',
      comment:
        'Layers: pages and layouts compose components, and components use lib. lib is the bottom layer and must not import components, layouts or pages at runtime. Type-only imports are allowed: they are erased at build. Tests may read component data.',
      severity: 'error',
      from: { path: '^src/lib/', pathNot: TESTS },
      to: {
        path: '^src/(components|layouts|pages)/',
        dependencyTypesNot: ['type-only'],
      },
    },
    {
      name: 'components-not-to-pages',
      comment:
        'Layers: pages compose components; a component must not import a page.',
      severity: 'error',
      from: { path: '^src/components/' },
      to: { path: '^src/pages/' },
    },
    {
      name: 'browser-safe',
      comment:
        'Modules that ship to the browser must not import astro:*, data files, settings readers or server-only commerce modules. Type-only imports are allowed: they are erased at build and add nothing to the bundle.',
      severity: 'error',
      from: {
        path: '^src/lib/(analytics/|cart\\.ts$|checkout/|catalog/|contact/|home/|locale\\.ts$|money\\.ts$|shopify/(checkout|env)\\.ts$|text\\.ts$|ui/)',
        pathNot: TESTS,
      },
      to: {
        path: '^(astro:|src/data/|src/lib/settings/|src/lib/commerce/(index|content|sku-check-loader|sources)\\.ts$|src/lib/shopify/(api|loader|source)\\.ts$)',
        dependencyTypesNot: ['type-only'],
      },
    },
    {
      name: 'shopify-is-removable',
      comment:
        'The Shopify module can be taken out (docs/catalog-sources.md): outside its folder, only the two registration points import it.',
      severity: 'error',
      from: {
        pathNot:
          '^src/lib/(shopify/|commerce/sources\\.ts$|ui/hosted-checkouts\\.ts$)',
      },
      to: { path: '^src/lib/shopify/' },
    },
    {
      name: 'content-language-server-only',
      comment:
        'The content language (CMS_LANGUAGE) is read once, at build or sync, by the content config, and handed to the schemas. No other module may import the reader, so the setting never reaches a browser bundle.',
      severity: 'error',
      from: {
        pathNot: ['^src/content\\.config\\.ts$', TESTS],
      },
      to: { path: '^src/lib/content-language\\.ts$' },
    },
    {
      name: 'settings-access',
      comment:
        'Only build-time config, commerce modules and scripts read data settings (sku.json); everything else reads the settings collection through src/lib/settings during render.',
      severity: 'error',
      from: {
        pathNot: '^(src/content\\.config\\.ts$|src/lib/commerce/|scripts/)',
      },
      to: { path: '^src/data/settings/' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    // node_modules is not excluded here: an excluded package drops its edges, so `node_modules/...` matchers never
    // fire. doNotFollow above already stops the walk there.
    exclude: {
      path: ['^reports/', '^dist/', '\\.astro/', 'test/fixtures'],
    },
    parser: 'swc',
    // Count `import type` as an edge, so a cycle made of types alone is reported.
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
    },
    moduleSystems: ['es6', 'cjs'],
  },
};
