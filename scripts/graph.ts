// Module-graph views: `npm run graph`. Writes two files to reports/graph/:
//   modules.html  for people: Mermaid diagrams, folder level then file level.
//   deps.txt      for agents: one `from → to` line per edge, packages collapsed.
// The source roots are src/ and the src/ of every workspace package. Resolve options come from
// tooling/dependency-cruiser/dependency-cruiser-graph.cjs. For a narrower question use
// `npx depcruise src --config tooling/dependency-cruiser/dependency-cruiser-graph.cjs -T text --focus <regex>`.
// docs/development/quality-tooling.md "Module graph" explains how to read both files.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { REPO_ROOT } from './lib/project-config.ts';
import { workspaceDirs } from './lib/link-modules.ts';

const OUT = 'reports/graph';
const ROOTS = [
  'src',
  ...workspaceDirs(REPO_ROOT).map((dir) => `${dir}/src`),
].filter((dir) => existsSync(join(REPO_ROOT, dir)));
if (ROOTS.length === 0) throw new Error('no src/ folder to draw');
const ALTERNATION = ROOTS.map((root) => root.replaceAll('.', '\\.')).join('|');
const BASE = `npx depcruise ${ROOTS.join(' ')} --config tooling/dependency-cruiser/dependency-cruiser-graph.cjs`;
const INTERNAL = `-I "^(${ALTERNATION})"`;
const FOLDERS = `-S "^(${ALTERNATION})/[^/]+"`;
const PACKAGES = `-S "^node_modules/(@[^/]+/[^/]+|[^/]+)"`;

function cruise(args: string): string {
  const run = spawnSync(`${BASE} ${args}`, {
    shell: true,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  });
  if (run.status !== 0) {
    process.stderr.write(run.stderr);
    throw new Error(`depcruise ${args} exited with ${run.status}`);
  }
  return run.stdout;
}

// A file with a type-only and a runtime import of the same module gives two
// identical edges; keep the first. Non-edge lines (nodes, subgraph ends) stay.
function dedupeEdges(text: string, arrow: string): string {
  const seen = new Set<string>();
  return text
    .split('\n')
    .filter((line) => {
      if (!line.includes(arrow)) return true;
      if (seen.has(line)) return false;
      seen.add(line);
      return true;
    })
    .join('\n');
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

const folders = dedupeEdges(cruise(`-T mermaid ${INTERNAL} ${FOLDERS}`), '-->');
const files = dedupeEdges(cruise(`-T mermaid ${INTERNAL}`), '-->');
const deps = dedupeEdges(cruise(`-T text ${PACKAGES}`), '→');

const html = `<!doctype html>
<meta charset="utf-8">
<title>Module graph</title>
<style>
  body { font: 14px system-ui, sans-serif; margin: 2rem; }
  pre.mermaid { overflow: auto; }
</style>
<h1>Module graph</h1>
<p>Production code under ${ROOTS.join(', ')}; tests and packages left out.
Generated ${new Date().toISOString().slice(0, 10)} by <code>npm run graph</code>.</p>
<h2>Folders</h2>
<pre class="mermaid">${escapeHtml(folders)}</pre>
<h2>Files</h2>
<pre class="mermaid">${escapeHtml(files)}</pre>
<script type="module">
  import mermaid from 'https://cdn.jsdelivr.net/npm/mermaid@12/dist/mermaid.esm.min.mjs';
  mermaid.initialize({ startOnLoad: true, maxEdges: 2000, flowchart: { useMaxWidth: false } });
</script>
`;

mkdirSync(OUT, { recursive: true });
writeFileSync(`${OUT}/modules.html`, html);
writeFileSync(`${OUT}/deps.txt`, deps);
console.log(
  `Wrote ${OUT}/modules.html and ${OUT}/deps.txt (${deps.trim().split('\n').length} edges)`,
);
