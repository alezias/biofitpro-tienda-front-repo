// Writes the generated field tables of docs/content-model.md from the schemas: `npm run content-model`.
// The renderer is src/lib/content-model/tables.ts. Its imports have no file extensions, which Node cannot load,
// so esbuild bundles it into a temporary file first (as scripts/sku-next.mjs does for src/lib/commerce/sku.ts).
// The unit test of the same renderer fails while the document is out of date, so the usual checks catch it.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

/** The part of the renderer this script calls, as the bundle exports it. */
interface Renderer {
  renderContentModel(
    uiHints: Record<string, { hidden?: boolean }>,
    sku: Record<string, unknown>,
  ): Map<string, string>;
  spliceTables(doc: string, tables: ReadonlyMap<string, string>): string;
}

const root = resolve(import.meta.dirname, '..');
const docPath = join(root, 'docs', 'content-model.md');
const dir = mkdtempSync(join(tmpdir(), 'bfp-content-model-'));

try {
  const outfile = join(dir, 'tables.mjs');
  await build({
    entryPoints: [join(root, 'src', 'lib', 'content-model', 'tables.ts')],
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile,
    logLevel: 'silent',
  });
  const renderer = (await import(pathToFileURL(outfile).href)) as Renderer;
  const { uiHints } = JSON.parse(
    readFileSync(join(root, 'anangke.json'), 'utf8'),
  ) as { uiHints: Record<string, { hidden?: boolean }> };
  const sku = JSON.parse(
    readFileSync(join(root, 'src', 'data', 'settings', 'sku.json'), 'utf8'),
  ) as Record<string, unknown>;
  const doc = readFileSync(docPath, 'utf8');
  const next = renderer.spliceTables(
    doc,
    renderer.renderContentModel(uiHints, sku),
  );
  if (next === doc) {
    console.log('docs/content-model.md: the tables are up to date');
  } else {
    writeFileSync(docPath, next);
    console.log('docs/content-model.md: the tables were written');
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
