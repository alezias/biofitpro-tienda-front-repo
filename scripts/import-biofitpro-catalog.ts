/**
 * Imports the BioFitPro catalog (docs/handoff/catalog/products.json) into the content collections:
 *
 *   src/content/products/<handle>.md      frontmatter; the first paragraph of the Markdown body
 *   src/content/categories/<handle>.yaml  one file per category
 *   src/assets/products/<handle>.webp     the photos, copied from the photos folder (outside the repo)
 *
 * Files with the extension .md, .yaml or .webp in those three folders that the import did not write (the template's
 * demo content) are removed. Other files stay. A second run writes the same files, so it changes nothing.
 * The import refuses to run when the git working tree has changes, unless --force is passed.
 *
 * Who owns the catalog is set in scripts/import-catalog.config.json (`catalogSource`). With "cms" the products
 * and categories are edited in the CMS, and the import stops before it writes or deletes anything, unless
 * --overwrite-cms-edits is passed (it lists the files it will change or delete, then runs). With "import" the
 * import runs as before. --dry-run lists the files and writes nothing, in both modes.
 *
 * Usage: npm run import:catalog -- --photos <folder with <handle>.webp files> [--catalog <products.json>] [--force]
 *        [--overwrite-cms-edits] [--dry-run]
 *        The photos folder can also come from the BIOFITPRO_PHOTOS environment variable.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { z } from 'astro/zod';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_CATALOG = 'docs/handoff/catalog/products.json';
const CONFIG_PATH = 'scripts/import-catalog.config.json';
const MANAGED_DIRS = [
  'src/content/products',
  'src/content/categories',
  'src/assets/products',
] as const;
// The only kinds of file the import removes from the managed folders.
const REMOVABLE_EXTENSIONS: ReadonlySet<string> = new Set([
  '.md',
  '.yaml',
  '.webp',
]);

// The catalog's shape, checked when it is read. The types below are inferred from it.
const productSchema = z.object({
  handle: z.string(),
  title: z.string(),
  brand: z.string().nullable(),
  category: z.object({ handle: z.string(), title: z.string() }),
  flavors: z.array(z.string()),
  variants: z.array(z.string()),
  size: z.string().nullable(),
  servings: z.number().int().positive().nullable(),
  benefits: z.array(z.string()),
  includes: z.array(z.string()),
  isCombo: z.boolean(),
  price: z.number().nonnegative(),
  currency: z.string(),
  promo: z.string().nullable(),
  extraCopy: z.string().nullable(),
  sourcePage: z.number().int().positive(),
  photo: z.object({
    image: z.string(),
    quality: z.enum(['ok', 'check', 'poor']),
    note: z.string().nullable(),
  }),
  confidence: z.enum(['high', 'medium', 'low']),
  reviewFields: z.array(z.string()),
  notes: z.string().nullable(),
  sku: z.string(),
  variantSkus: z.array(
    z.object({
      type: z.enum(['flavor', 'variant']),
      name: z.string(),
      sku: z.string(),
    }),
  ),
  catalogPage: z.number().int().positive(),
  reviewNote: z.string().nullable(),
});

export const catalogSchema = z.object({
  currency: z.string(),
  categories: z.array(
    z.object({ handle: z.string(), title: z.string(), order: z.number() }),
  ),
  products: z.array(productSchema),
});

export type Catalog = z.infer<typeof catalogSchema>;
export type CatalogProduct = z.infer<typeof productSchema>;
export type CatalogCategory = Catalog['categories'][number];

type Accent = 'default' | 'accent-1' | 'accent-2' | 'accent-3';
type Icon =
  | 'dumbbell'
  | 'bolt'
  | 'flame'
  | 'curves'
  | 'capsule'
  | 'heart'
  | 'shield'
  | 'smile'
  | 'leaf';

interface CategorySpec {
  skuCode: string;
  accent: Accent;
  icon: Icon;
}

// The category codes of docs/handoff/catalog/sku-scheme.md; the icons are the names of the icon set.
const CATEGORY_SPECS = new Map<string, CategorySpec>([
  ['proteinas', { skuCode: 'PRO', accent: 'default', icon: 'dumbbell' }],
  [
    'colageno-con-proteina',
    { skuCode: 'COL', accent: 'default', icon: 'leaf' },
  ],
  ['creatinas', { skuCode: 'CRE', accent: 'default', icon: 'bolt' }],
  ['fibras', { skuCode: 'FIB', accent: 'default', icon: 'leaf' }],
  ['perdida-de-peso', { skuCode: 'PES', accent: 'default', icon: 'flame' }],
  ['volumen-y-curvas', { skuCode: 'VOL', accent: 'default', icon: 'curves' }],
  [
    'suplementos-y-vitaminas',
    { skuCode: 'SUP', accent: 'default', icon: 'capsule' },
  ],
  ['desparasitantes', { skuCode: 'DES', accent: 'default', icon: 'leaf' }],
  ['jarabes', { skuCode: 'JAR', accent: 'default', icon: 'leaf' }],
  [
    'vitaminas-para-ninos',
    { skuCode: 'KID', accent: 'accent-1', icon: 'smile' },
  ],
  ['gomitas', { skuCode: 'GOM', accent: 'default', icon: 'leaf' }],
  ['cuidado-femenino', { skuCode: 'FEM', accent: 'accent-2', icon: 'heart' }],
  [
    'potencia-masculina',
    { skuCode: 'MAS', accent: 'accent-3', icon: 'shield' },
  ],
]);

// The products shown in the "Destacados" section of the home page, by exact title.
export const FEATURED_TITLES: readonly string[] = [
  'Whey Protein',
  'Creatina Monohidratada',
  'Omega 3',
  'Gomitas de Vinagre de Manzana',
  'Combo Glúteos + Obsequio',
  'Mass Gainer',
  'Colágeno Cápsulas',
  'Ashwagandha KSM-66',
];

const SKU = /^BFP-([A-Z0-9]{2,5})-(\d{3})$/;
const SAFE_HANDLE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// A variant SKU is its product SKU and a 2 to 4 letter code, as docs/handoff/catalog/sku-scheme.md gives it.
const VARIANT_SKU = /^BFP-[A-Z0-9]{2,5}-\d{3}-[A-Z]{2,4}$/;

type Scalar = string | number | boolean;
interface YamlMap {
  [key: string]: YamlItem | YamlItem[] | undefined;
}
type YamlItem = Scalar | YamlMap;

// Type aliases, not interfaces: only an alias takes the index signature that the YAML writer needs.
type Money = {
  amount: number;
  currency: string;
};

type VariantData = {
  id: string;
  sku: string;
  title: string;
  price: Money;
};

export type ProductData = {
  title: string;
  sku: string;
  images: { src: string; alt: string }[];
  variants: VariantData[];
  categories: string[];
  order: number;
  brand?: string;
  size?: string;
  servings?: number;
  benefits: string[];
  includes: string[];
  isCombo: boolean;
  promo?: string;
  featured: boolean;
  variantKind?: 'flavor' | 'option';
  reviewNote?: string;
  catalogPage: number;
};

export type ProductEntry = {
  handle: string;
  data: ProductData;
  body: string;
};

export type CategoryData = {
  title: string;
  skuCode: string;
  order: number;
  accent: Accent;
  icon: Icon;
};

export interface PlannedFile {
  /** Path from the repo root, with forward slashes. */
  path: string;
  content: string;
}

export interface CatalogPlan {
  files: PlannedFile[];
  /** Handles of the products whose photos are copied. */
  photos: string[];
}

export interface ApplyResult {
  written: number;
  copied: number;
  /** Paths from the repo root of the files that were deleted. */
  removed: string[];
}

/** What an import would do to the managed folders, computed without touching the disk. */
export interface CatalogChanges {
  /** The files whose content is new or different. */
  write: PlannedFile[];
  /** The handles of the photos that are new or different. */
  copy: string[];
  /** Paths from the repo root of the files the plan does not name. */
  remove: string[];
}

export type CatalogSource = 'cms' | 'import';

export interface ImportPaths {
  catalogPath: string;
  photosDir: string;
  /** True when `--force` lets the import run on a git working tree with changes. */
  force: boolean;
}

const configSchema = z.object({ catalogSource: z.enum(['cms', 'import']) });

/** The catalog source of the config file. A missing file, text that is not JSON or any other value is an error. */
export function readCatalogSource(configFile: string): CatalogSource {
  const text = readIfExists(configFile);
  if (text === undefined)
    throw new Error(
      `Cannot read ${configFile}: create it with { "catalogSource": "cms" } or { "catalogSource": "import" }`,
    );
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`${configFile} is not valid JSON`);
  }
  const config = configSchema.safeParse(json);
  if (!config.success)
    throw new Error(`${configFile}: "catalogSource" must be "cms" or "import"`);
  return config.data.catalogSource;
}

/** The catalog text as the site shows it: Unicode NFC, and the brand without the umlaut (the site never uses it). */
export function siteText(value: string): string {
  return value.normalize('NFC').replaceAll('Mönverd', 'Monverd');
}

function categorySpec(handle: string): CategorySpec {
  const spec = CATEGORY_SPECS.get(handle);
  if (!spec)
    throw new Error(
      `Unknown category "${handle}": add it to CATEGORY_SPECS and to sku-scheme.md`,
    );
  return spec;
}

/** A handle becomes a file name, so only lowercase letters, digits and single hyphens are allowed. */
export function isSafeHandle(handle: string): boolean {
  return SAFE_HANDLE.test(handle);
}

function checkHandle(handle: string): void {
  if (!isSafeHandle(handle))
    throw new Error(
      `Handle "${handle}" is not a file name: use lowercase letters, digits and single hyphens`,
    );
}

function variantOf(p: CatalogProduct, name: string): VariantData {
  const entry = p.variantSkus.find((v) => v.name === name);
  if (!entry)
    throw new Error(`${p.handle}: no SKU for "${name}" in variantSkus`);
  if (typeof entry.sku !== 'string' || !VARIANT_SKU.test(entry.sku))
    throw new Error(
      `${p.handle}: variant SKU ${JSON.stringify(entry.sku)} is not of the form BFP-XXX-000-CODE, see sku-scheme.md`,
    );
  if (!entry.sku.startsWith(`${p.sku}-`))
    throw new Error(
      `${p.handle}: variant SKU ${entry.sku} is not under ${p.sku}`,
    );
  return {
    id: entry.sku.toLowerCase(),
    sku: entry.sku,
    title: siteText(name),
    price: { amount: p.price, currency: p.currency },
  };
}

/** The product's own SKU, for a product without flavors or options. */
function defaultVariantOf(p: CatalogProduct): VariantData {
  return {
    id: p.sku.toLowerCase(),
    sku: p.sku,
    title: 'Default',
    price: { amount: p.price, currency: p.currency },
  };
}

/** A sentence ends with one period: text that already ends in punctuation gets none. */
function sentence(text: string): string {
  return /[.!?]$/.test(text) ? text : `${text}.`;
}

/** The internal note: the catalog's own note first, then what to check, when a field or the photo is flagged. */
function reviewNoteOf(p: CatalogProduct): string | undefined {
  const parts: string[] = [];
  if (p.reviewNote) parts.push(p.reviewNote);
  if (p.reviewFields.length > 0 || p.photo.quality !== 'ok') {
    if (p.reviewFields.length > 0)
      parts.push(sentence(`Check: ${p.reviewFields.join(', ')}`));
    if (p.photo.quality !== 'ok')
      parts.push(
        sentence(
          `Photo ${p.photo.quality}${p.photo.note ? `: ${p.photo.note}` : ''}`,
        ),
      );
    parts.push(sentence(`Confidence ${p.confidence}`));
    if (p.notes) parts.push(sentence(`Notes: ${p.notes}`));
  }
  return parts.length > 0 ? siteText(parts.join(' ')) : undefined;
}

/** Maps one catalog product to the content file of a product. Throws when the catalog contradicts the mapping. */
export function mapProduct(
  p: CatalogProduct,
  { order, featured }: { order: number; featured: boolean },
): ProductEntry {
  checkHandle(p.handle);
  const category = categorySpec(p.category.handle);
  const sku = SKU.exec(p.sku);
  if (!sku || sku[1] !== category.skuCode)
    throw new Error(
      `${p.handle}: SKU ${p.sku} does not use the code of its category ${p.category.handle} (${category.skuCode})`,
    );
  if (p.flavors.length > 0 && p.variants.length > 0)
    throw new Error(`${p.handle}: has both flavors and options`);
  if (p.photo.image !== `images/${p.handle}.webp`)
    throw new Error(
      `${p.handle}: photo ${p.photo.image} is not images/${p.handle}.webp`,
    );

  const names = p.flavors.length > 0 ? p.flavors : p.variants;
  const variantKind =
    p.flavors.length > 0
      ? 'flavor'
      : p.variants.length > 0
        ? 'option'
        : undefined;
  const reviewNote = reviewNoteOf(p);
  const promo = p.promo ? siteText(p.promo) : undefined;
  const brand = p.brand ? siteText(p.brand) : undefined;
  const size = p.size ? siteText(p.size) : undefined;

  return {
    handle: p.handle,
    data: {
      title: siteText(p.title),
      sku: p.sku,
      images: [
        {
          src: `../../assets/products/${p.handle}.webp`,
          alt: siteText(p.title),
        },
      ],
      variants:
        names.length > 0
          ? names.map((name) => variantOf(p, name))
          : [defaultVariantOf(p)],
      categories: [p.category.handle],
      order,
      ...(brand ? { brand } : {}),
      ...(size ? { size } : {}),
      ...(p.servings !== null ? { servings: p.servings } : {}),
      benefits: p.benefits.map(siteText),
      includes: p.includes.map(siteText),
      isCombo: p.isCombo,
      ...(promo ? { promo } : {}),
      featured,
      ...(variantKind ? { variantKind } : {}),
      ...(reviewNote ? { reviewNote } : {}),
      catalogPage: p.catalogPage,
    },
    body: p.extraCopy ? siteText(p.extraCopy) : '',
  };
}

/** Maps one catalog category to its content file. */
export function mapCategory(c: CatalogCategory): CategoryData {
  checkHandle(c.handle);
  const spec = categorySpec(c.handle);
  return {
    title: siteText(c.title),
    skuCode: spec.skuCode,
    order: c.order,
    accent: spec.accent,
    icon: spec.icon,
  };
}

function scalar(value: Scalar): string {
  return typeof value === 'string' ? JSON.stringify(value) : String(value);
}

/** YAML lines for a map: strings are JSON-quoted, which is valid YAML. Undefined values are left out. */
function yamlLines(map: YamlMap, indent: string): string[] {
  return Object.entries(map).flatMap(([key, value]) => {
    if (value === undefined) return [];
    if (Array.isArray(value)) {
      if (value.length === 0) return [`${indent}${key}: []`];
      return [
        `${indent}${key}:`,
        ...value.flatMap((item) => itemLines(item, `${indent}  `)),
      ];
    }
    if (typeof value === 'object')
      return [`${indent}${key}:`, ...yamlLines(value, `${indent}  `)];
    return [`${indent}${key}: ${scalar(value)}`];
  });
}

function itemLines(item: YamlItem, indent: string): string[] {
  if (typeof item !== 'object') return [`${indent}- ${scalar(item)}`];
  const [first = '', ...rest] = yamlLines(item, `${indent}  `);
  return [`${indent}- ${first.slice(indent.length + 2)}`, ...rest];
}

export function renderProduct({ data, body }: ProductEntry): string {
  const head = `---\n${yamlLines(data, '').join('\n')}\n---\n`;
  return body ? `${head}\n${body}\n` : head;
}

export function renderCategory(data: CategoryData): string {
  return `${yamlLines(data, '').join('\n')}\n`;
}

/** The handles of the products named in FEATURED_TITLES. A title that matches other than one product is an error. */
function featuredHandles(
  products: readonly CatalogProduct[],
  titles: readonly string[],
): Set<string> {
  return new Set(
    titles.map((title) => {
      const matches = products.filter((p) => siteText(p.title) === title);
      const [only, ...others] = matches;
      if (!only || others.length > 0)
        throw new Error(
          `Featured title "${title}" matches ${matches.length} products, expected 1`,
        );
      return only.handle;
    }),
  );
}

/** Everything the import writes, computed without touching the disk. */
export function planCatalog(
  catalog: Catalog,
  featuredTitles: readonly string[] = FEATURED_TITLES,
): CatalogPlan {
  const featured = featuredHandles(catalog.products, featuredTitles);
  const categoryHandles = new Set(catalog.categories.map((c) => c.handle));
  const handles = new Set<string>();
  const skus = new Set<string>();
  const files: PlannedFile[] = [];

  for (const [index, p] of catalog.products.entries()) {
    if (handles.has(p.handle))
      throw new Error(`Duplicate product handle "${p.handle}"`);
    if (skus.has(p.sku)) throw new Error(`Duplicate product SKU ${p.sku}`);
    if (!categoryHandles.has(p.category.handle))
      throw new Error(
        `${p.handle}: category ${p.category.handle} is not in the catalog`,
      );
    handles.add(p.handle);
    skus.add(p.sku);
    const entry = mapProduct(p, {
      order: index + 1,
      featured: featured.has(p.handle),
    });
    files.push({
      path: `src/content/products/${p.handle}.md`,
      content: renderProduct(entry),
    });
  }

  for (const c of catalog.categories)
    files.push({
      path: `src/content/categories/${c.handle}.yaml`,
      content: renderCategory(mapCategory(c)),
    });

  return { files, photos: catalog.products.map((p) => p.handle) };
}

const photoPath = (handle: string): string =>
  `src/assets/products/${handle}.webp`;

function readIfExists(file: string): string | undefined {
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : undefined;
}

function sameBytes(a: string, b: string): boolean {
  return fs.existsSync(b) && fs.readFileSync(a).equals(fs.readFileSync(b));
}

/**
 * What writing the plan under `root` would change: the files whose content differs, the photos whose bytes
 * differ, and the files of the managed folders that the plan does not name. Throws when a photo is missing.
 */
export function planChanges(
  root: string,
  plan: CatalogPlan,
  photosDir: string,
): CatalogChanges {
  const missing = plan.photos.filter(
    (handle) => !fs.existsSync(path.join(photosDir, `${handle}.webp`)),
  );
  if (missing.length > 0)
    throw new Error(
      `Photos not found in ${photosDir}: ${missing.map((h) => `${h}.webp`).join(', ')}`,
    );

  const planned = new Set([
    ...plan.files.map((f) => f.path),
    ...plan.photos.map(photoPath),
  ]);
  const remove: string[] = [];
  for (const dir of MANAGED_DIRS) {
    const full = path.join(root, dir);
    if (!fs.existsSync(full)) continue;
    for (const entry of fs.readdirSync(full, { withFileTypes: true })) {
      if (
        !entry.isFile() ||
        planned.has(`${dir}/${entry.name}`) ||
        !REMOVABLE_EXTENSIONS.has(path.extname(entry.name))
      )
        continue;
      remove.push(`${dir}/${entry.name}`);
    }
  }

  return {
    write: plan.files.filter(
      (file) => readIfExists(path.join(root, file.path)) !== file.content,
    ),
    copy: plan.photos.filter(
      (handle) =>
        !sameBytes(
          path.join(photosDir, `${handle}.webp`),
          path.join(root, photoPath(handle)),
        ),
    ),
    remove,
  };
}

/** One line per change, for the list that comes before an overwrite and for a dry run. */
export function describeChanges(changes: CatalogChanges): string[] {
  return [
    ...changes.write.map((file) => `write ${file.path}`),
    ...changes.copy.map((handle) => `copy ${photoPath(handle)}`),
    ...changes.remove.map((file) => `delete ${file}`),
    `${changes.write.length} files to write, ${changes.copy.length} photos to copy, ${changes.remove.length} files to delete.`,
  ];
}

/**
 * Writes the plan under `root`, copies the photos, and removes the files of the managed folders that the
 * plan does not name. Files that are already equal are left alone, so a second run changes nothing.
 */
export function applyCatalog(
  root: string,
  plan: CatalogPlan,
  photosDir: string,
): ApplyResult {
  const changes = planChanges(root, plan, photosDir);

  for (const file of changes.write) {
    const target = path.join(root, file.path);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, file.content);
  }

  for (const handle of changes.copy) {
    const to = path.join(root, photoPath(handle));
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(path.join(photosDir, `${handle}.webp`), to);
  }

  for (const file of changes.remove) fs.rmSync(path.join(root, file));

  return {
    written: changes.write.length,
    copied: changes.copy.length,
    removed: changes.remove,
  };
}

/**
 * Refuses to run when the git working tree at `cwd` has changes (modified, staged or untracked files), so that the
 * import can be reviewed and reverted with git. A folder that git cannot read is refused too.
 */
export function assertCleanWorkingTree(cwd: string): void {
  let status: string;
  try {
    status = execFileSync('git', ['status', '--porcelain'], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    throw new Error(
      `Cannot read the git status of ${cwd}: run the import inside the repository, or pass --force`,
    );
  }
  if (status !== '')
    throw new Error(
      'The git working tree has changes: commit or stash them first, or pass --force',
    );
}

export interface ImportOptions {
  /** The value of `--photos`, when given. */
  photos: string | undefined;
  /** The value of `--catalog`, when given. */
  catalog: string | undefined;
  force: boolean;
  overwriteCmsEdits: boolean;
  dryRun: boolean;
}

/** The command-line flags alone: `--photos <dir>`, `--catalog <file>`, `--force`, `--overwrite-cms-edits` and `--dry-run`. */
export function parseOptions(argv: readonly string[]): ImportOptions {
  const flags = new Map<string, string>();
  const switches = new Set<string>();
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (
      flag === '--force' ||
      flag === '--overwrite-cms-edits' ||
      flag === '--dry-run'
    ) {
      switches.add(flag);
      continue;
    }
    const value = argv[i + 1];
    if (
      flag === undefined ||
      (flag !== '--photos' && flag !== '--catalog') ||
      value === undefined
    )
      throw new Error(`Unknown or incomplete argument "${flag ?? ''}"`);
    flags.set(flag, value);
    i++;
  }
  return {
    photos: flags.get('--photos'),
    catalog: flags.get('--catalog'),
    force: switches.has('--force'),
    overwriteCmsEdits: switches.has('--overwrite-cms-edits'),
    dryRun: switches.has('--dry-run'),
  };
}

/** The paths and `--force`, with the photos folder from `--photos` or BIOFITPRO_PHOTOS. */
export function parseArgs(
  argv: readonly string[],
  env: Readonly<Record<string, string | undefined>>,
  repoRoot: string,
): ImportPaths {
  const options = parseOptions(argv);
  const photos = options.photos ?? env.BIOFITPRO_PHOTOS;
  if (!photos)
    throw new Error(
      'Give the photos folder: npm run import:catalog -- --photos <folder>, or set BIOFITPRO_PHOTOS',
    );
  return {
    catalogPath: path.resolve(repoRoot, options.catalog ?? DEFAULT_CATALOG),
    photosDir: path.resolve(photos),
    force: options.force,
  };
}

/**
 * Runs the import for the repo at `repoRoot` and reports through `log`. While the catalog source is "cms" it
 * throws before it reads the catalog or touches a file, unless `--overwrite-cms-edits` or `--dry-run` is given.
 */
export function runImport(
  argv: readonly string[],
  env: Readonly<Record<string, string | undefined>>,
  repoRoot: string,
  log: (line: string) => void = console.log,
): void {
  const source = readCatalogSource(path.join(repoRoot, CONFIG_PATH));
  const { overwriteCmsEdits, dryRun } = parseOptions(argv);
  if (source === 'cms' && !overwriteCmsEdits && !dryRun)
    throw new Error(
      `The catalog source is "cms": the products and categories are edited in the CMS, and this import would overwrite those edits and delete what the CMS added. Nothing was changed. ` +
        `To replace the CMS content once, run it again with --overwrite-cms-edits (add --dry-run to see the files first). ` +
        `To hand the catalog back to the import, set "catalogSource" to "import" in ${CONFIG_PATH}.`,
    );

  const { catalogPath, photosDir, force } = parseArgs(argv, env, repoRoot);
  if (!dryRun && !force) assertCleanWorkingTree(repoRoot);
  const catalog = catalogSchema.parse(
    JSON.parse(fs.readFileSync(catalogPath, 'utf8')),
  );
  const plan = planCatalog(catalog);

  if (dryRun || source === 'cms') {
    for (const line of describeChanges(planChanges(repoRoot, plan, photosDir)))
      log(line);
    if (dryRun) {
      log(
        source === 'cms'
          ? 'Dry run: nothing was changed. The catalog source is "cms", so a real run needs --overwrite-cms-edits.'
          : 'Dry run: nothing was changed.',
      );
      return;
    }
  }

  const result = applyCatalog(repoRoot, plan, photosDir);
  log(
    `${catalog.products.length} products, ${catalog.categories.length} categories: ${result.written} files written, ${result.copied} photos copied, ${removedSummary(result.removed)}.`,
  );
}

/**
 * The removed files, by path. The catalog does not name them: they may be the template's demo content or files
 * the CMS added, so the summary does not call them demo files.
 */
function removedSummary(paths: readonly string[]): string {
  if (paths.length === 0) return '0 files removed';
  const noun = paths.length === 1 ? 'file' : 'files';
  return `${paths.length} ${noun} removed (not in the catalog): ${paths.join(', ')}`;
}

/**
 * Runs the import for the command line: the summary goes to `log`; a refusal or any other error goes to `fail` as
 * one line, with no stack trace. Returns the process exit code.
 */
export function runCli(
  argv: readonly string[],
  env: Readonly<Record<string, string | undefined>>,
  repoRoot: string,
  log: (line: string) => void = console.log,
  fail: (line: string) => void = console.error,
): number {
  try {
    runImport(argv, env, repoRoot, log);
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    fail(`import:catalog: ${message}`);
    return 1;
  }
}

// Runs only when this file is the entry point, so the tests can import the mapping without importing the catalog.
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href)
  process.exitCode = runCli(process.argv.slice(2), process.env, root);
