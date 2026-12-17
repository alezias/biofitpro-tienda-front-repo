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
