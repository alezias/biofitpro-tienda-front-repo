import { execFileSync, spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import {
  applyCatalog,
  assertCleanWorkingTree,
  type CatalogProduct,
  catalogSchema,
  describeChanges,
  FEATURED_TITLES,
  isSafeHandle,
  mapCategory,
  mapProduct,
  parseArgs,
  parseOptions,
  planCatalog,
  planChanges,
  readCatalogSource,
  renderCategory,
  renderProduct,
  runCli,
  runImport,
} from './import-biofitpro-catalog.ts';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));

// Each test gets its own temp folders; they are removed after the test.
const tempDirs: string[] = [];
function tempDir(): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'catalog-import-'));
  tempDirs.push(dir);
  return dir;
}
afterEach(() => {
  for (const dir of tempDirs.splice(0))
    rmSync(dir, { recursive: true, force: true });
});

function writeFile(root: string, relative: string, content: string): void {
  const file = path.join(root, relative);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, content);
}

/** A valid product, a supplement without flavors, options or combo. Override what the test needs. */
function makeProduct(overrides: Partial<CatalogProduct> = {}): CatalogProduct {
  return {
    handle: 'omega-3',
    title: 'Omega 3',
    brand: 'Monverd',
    category: {
      handle: 'suplementos-y-vitaminas',
      title: 'Suplementos y Vitaminas',
    },
    flavors: [],
    variants: [],
    size: '60 cápsulas',
    servings: 60,
    benefits: ['Salud cardiovascular'],
    includes: [],
    isCombo: false,
    price: 15,
    currency: 'USD',
    promo: null,
    extraCopy: null,
    sourcePage: 9,
    photo: { image: 'images/omega-3.webp', quality: 'ok', note: null },
    confidence: 'high',
    reviewFields: [],
    notes: null,
    sku: 'BFP-SUP-001',
    variantSkus: [],
    catalogPage: 9,
    reviewNote: null,
    ...overrides,
  };
}

function makeCatalog(products: CatalogProduct[]) {
  return {
    currency: 'USD',
    categories: [
      {
        handle: 'suplementos-y-vitaminas',
        title: 'Suplementos y Vitaminas',
        order: 7,
      },
      { handle: 'proteinas', title: 'Proteínas', order: 1 },
    ],
    products,
  };
}

function errorMessage(run: () => unknown): string {
  try {
    run();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  throw new Error('expected the call to throw');
}

const CMS_REFUSAL =
  'The catalog source is "cms": the products and categories are edited in the CMS, and this import would overwrite those edits and delete what the CMS added. Nothing was changed. To replace the CMS content once, run it again with --overwrite-cms-edits (add --dry-run to see the files first). To hand the catalog back to the import, set "catalogSource" to "import" in scripts/import-catalog.config.json.';

const map = (p: CatalogProduct, featured = false) =>
  mapProduct(p, { order: 1, featured }).data;

describe('mapProduct', () => {
  it('maps a flavor product: one variant per flavor, with the SKU from variantSkus', () => {
    const product = makeProduct({
      handle: 'whey-protein',
      title: 'Whey Protein',
      category: { handle: 'proteinas', title: 'Proteínas' },
      sku: 'BFP-PRO-001',
      flavors: ['Chocolate', 'Oreo'],
      size: '4 lb',
      servings: 60,
      price: 45,
      variantSkus: [
        { type: 'flavor', name: 'Chocolate', sku: 'BFP-PRO-001-CHO' },
        { type: 'flavor', name: 'Oreo', sku: 'BFP-PRO-001-ORE' },
      ],
      photo: {
        image: 'images/whey-protein.webp',
        quality: 'ok',
        note: null,
      },
      catalogPage: 2,
    });

    expect(map(product, true)).toEqual({
      title: 'Whey Protein',
      sku: 'BFP-PRO-001',
      images: [
        {
          src: '../../assets/products/whey-protein.webp',
          alt: 'Whey Protein',
        },
      ],
      variants: [
        {
          id: 'bfp-pro-001-cho',
          sku: 'BFP-PRO-001-CHO',
          title: 'Chocolate',
          price: { amount: 45, currency: 'USD' },
        },
        {
          id: 'bfp-pro-001-ore',
          sku: 'BFP-PRO-001-ORE',
          title: 'Oreo',
          price: { amount: 45, currency: 'USD' },
        },
      ],
      categories: ['proteinas'],
      order: 1,
      brand: 'Monverd',
      size: '4 lb',
      servings: 60,
      benefits: ['Salud cardiovascular'],
      includes: [],
      isCombo: false,
      featured: true,
      variantKind: 'flavor',
      catalogPage: 2,
    });
  });

  it('maps an option product: variantKind option, one variant per option', () => {
    const data = map(
      makeProduct({
        handle: 'colagenos-hidrolizados',
        title: 'Colágenos Hidrolizados',
        category: { handle: 'suplementos-y-vitaminas', title: 'Suplementos' },
        sku: 'BFP-SUP-042',
        variants: ['Colágeno Hidrolizado', 'Colágeno Americano Marino'],
        photo: {
          image: 'images/colagenos-hidrolizados.webp',
          quality: 'ok',
          note: null,
        },
        variantSkus: [
          {
            type: 'variant',
            name: 'Colágeno Hidrolizado',
            sku: 'BFP-SUP-042-HID',
          },
          {
            type: 'variant',
            name: 'Colágeno Americano Marino',
            sku: 'BFP-SUP-042-MAR',
          },
        ],
      }),
    );

    expect(data.variantKind).toBe('option');
    expect(data.variants.map((v) => [v.id, v.title])).toEqual([
      ['bfp-sup-042-hid', 'Colágeno Hidrolizado'],
      ['bfp-sup-042-mar', 'Colágeno Americano Marino'],
    ]);
  });

  it('maps a product without flavors or options to one Default variant with the product SKU', () => {
    const data = map(makeProduct());

    expect(data.variants).toEqual([
      {
        id: 'bfp-sup-001',
        sku: 'BFP-SUP-001',
        title: 'Default',
        price: { amount: 15, currency: 'USD' },
      },
    ]);
    expect(data).not.toHaveProperty('variantKind');
  });

  it('maps a combo: isCombo, the items in order, and the first paragraph of extraCopy as the body', () => {
    const entry = mapProduct(
      makeProduct({
        handle: 'combo-gluteos-con-obsequio',
        title: 'Combo Glúteos + Obsequio',
        category: { handle: 'volumen-y-curvas', title: 'Volumen' },
        sku: 'BFP-VOL-010',
        isCombo: true,
        includes: ['Peptonas', 'Gomitas BBL', 'Obsequio: Aguaje Hinojo'],
        benefits: [],
        extraCopy: '2 meses de duración',
        photo: {
          image: 'images/combo-gluteos-con-obsequio.webp',
          quality: 'ok',
          note: null,
        },
      }),
      { order: 90, featured: false },
    );

    expect(entry.data.isCombo).toBe(true);
    expect(entry.data.includes).toEqual([
      'Peptonas',
      'Gomitas BBL',
      'Obsequio: Aguaje Hinojo',
    ]);
    expect(entry.body).toBe('2 meses de duración');
    expect(entry.data.order).toBe(90);
  });

  it('leaves out the null fields instead of writing them', () => {
    const data = map(
      makeProduct({
        brand: null,
        size: null,
        servings: null,
        promo: null,
        reviewNote: null,
      }),
    );

    for (const key of ['brand', 'size', 'servings', 'promo', 'reviewNote'])
      expect(data).not.toHaveProperty(key);
  });

  it('keeps the promo label', () => {
    const data = map(makeProduct({ promo: '3 x $50.00' }));

    expect(data.promo).toBe('3 x $50.00');
  });

  it.each([
    ['Mönverd', 'Monverd'],
    ['Mönverd', 'Monverd'],
  ])('writes the brand "%s" as "%s", without the umlaut', (brand, expected) => {
    expect(map(makeProduct({ brand })).brand).toBe(expected);
  });

  it('removes the umlaut from the title, the photo text and the body too', () => {
    const entry = mapProduct(
      makeProduct({
        title: 'Mönverd Omega',
        extraCopy: 'Hecho por Mönverd',
      }),
      { order: 1, featured: false },
    );

    expect(entry.data.title).toBe('Monverd Omega');
    expect(entry.data.images[0]?.alt).toBe('Monverd Omega');
    expect(entry.body).toBe('Hecho por Monverd');
  });

  it('fails when a variant has no SKU in variantSkus', () => {
    const run = () =>
      mapProduct(makeProduct({ flavors: ['Chocolate'], variantSkus: [] }), {
        order: 1,
        featured: false,
      });

    expect(errorMessage(run)).toBe(
      'omega-3: no SKU for "Chocolate" in variantSkus',
    );
  });

  it('fails when a product has both flavors and options', () => {
    const run = () =>
      mapProduct(
        makeProduct({
          flavors: ['Chocolate'],
          variants: ['Grande'],
          variantSkus: [
            { type: 'flavor', name: 'Chocolate', sku: 'BFP-SUP-001-CHO' },
            { type: 'variant', name: 'Grande', sku: 'BFP-SUP-001-GRA' },
          ],
        }),
        { order: 1, featured: false },
      );

    expect(errorMessage(run)).toBe('omega-3: has both flavors and options');
  });

  it('fails when a variant SKU is not under its product SKU', () => {
    const run = () =>
      mapProduct(
        makeProduct({
          flavors: ['Chocolate'],
          variantSkus: [
            { type: 'flavor', name: 'Chocolate', sku: 'BFP-SUP-002-CHO' },
          ],
        }),
        { order: 1, featured: false },
      );

    expect(errorMessage(run)).toBe(
      'omega-3: variant SKU BFP-SUP-002-CHO is not under BFP-SUP-001',
    );
  });

  it.each([
    'BFP-SUP-001',
    'BFP-SUP-001-cho',
    'BFP-SUP-001-CHOCO',
    'BFP-SUP-001-C1',
    'BFP-SUP-01-CHO',
    ' BFP-SUP-001-CHO',
  ])(
    'refuses the variant SKU "%s", which is not of the form in sku-scheme.md',
    (sku) => {
      const run = () =>
        mapProduct(
          makeProduct({
            flavors: ['Chocolate'],
            variantSkus: [{ type: 'flavor', name: 'Chocolate', sku }],
          }),
          { order: 1, featured: false },
        );

      expect(errorMessage(run)).toBe(
        `omega-3: variant SKU ${JSON.stringify(sku)} is not of the form BFP-XXX-000-CODE, see sku-scheme.md`,
      );
    },
  );

  it('refuses a variant SKU that is not a string, including an array that would read as one', () => {
    const runWith = (sku: unknown) => () =>
      mapProduct(
        makeProduct({
          flavors: ['Chocolate'],
          variantSkus: [
            { type: 'flavor', name: 'Chocolate', sku: sku as string },
          ],
        }),
        { order: 1, featured: false },
      );

    expect(errorMessage(runWith(42))).toBe(
      'omega-3: variant SKU 42 is not of the form BFP-XXX-000-CODE, see sku-scheme.md',
    );
    expect(errorMessage(runWith(['BFP-SUP-001-CHO']))).toBe(
      'omega-3: variant SKU ["BFP-SUP-001-CHO"] is not of the form BFP-XXX-000-CODE, see sku-scheme.md',
    );
  });

  it('fails when the product SKU uses another category code', () => {
    const run = () =>
      mapProduct(makeProduct({ sku: 'BFP-PRO-001' }), {
        order: 1,
        featured: false,
      });

    expect(errorMessage(run)).toBe(
      'omega-3: SKU BFP-PRO-001 does not use the code of its category suplementos-y-vitaminas (SUP)',
    );
  });

  it('fails on a category that the mapping does not know', () => {
    const run = () =>
      mapProduct(
        makeProduct({ category: { handle: 'nueva', title: 'Nueva' } }),
        { order: 1, featured: false },
      );

    expect(errorMessage(run)).toBe(
      'Unknown category "nueva": add it to CATEGORY_SPECS and to sku-scheme.md',
    );
  });

  it('fails when the photo is not the photo named after the handle', () => {
    const run = () =>
      mapProduct(
        makeProduct({
          photo: { image: 'images/other.webp', quality: 'ok', note: null },
        }),
        { order: 1, featured: false },
      );

    expect(errorMessage(run)).toBe(
      'omega-3: photo images/other.webp is not images/omega-3.webp',
    );
  });

  it.each([
    ['a', true],
    ['a1', true],
    ['a-1', true],
    ['omega-3', true],
    ['A', false],
    ['a--b', false],
    ['a-', false],
    ['-a', false],
    ['a_b', false],
    ['a.b', false],
    ['a/b', false],
    ['../x', false],
    ['', false],
  ])('isSafeHandle("%s") is %s', (handle, safe) => {
    expect(isSafeHandle(handle)).toBe(safe);
  });

  it('refuses a handle that is not a safe file name, before anything else', () => {
    const run = () =>
      mapProduct(makeProduct({ handle: '../x' }), {
        order: 1,
        featured: false,
      });

    expect(errorMessage(run)).toBe(
      'Handle "../x" is not a file name: use lowercase letters, digits and single hyphens',
    );
  });
});

describe('review note', () => {
  it('puts the catalog note first, then what to check, the photo, the confidence and the notes', () => {
    const data = map(
      makeProduct({
        reviewNote: 'Catalog says 400 g.',
        reviewFields: ['size'],
        photo: {
          image: 'images/omega-3.webp',
          quality: 'check',
          note: 'Shadow',
        },
        confidence: 'medium',
        notes: 'Read from a small label.',
      }),
    );

    expect(data.reviewNote).toBe(
      'Catalog says 400 g. Check: size. Photo check: Shadow. Confidence medium. Notes: Read from a small label.',
    );
  });

  it('flags a poor photo without a note', () => {
    const data = map(
      makeProduct({
        photo: { image: 'images/omega-3.webp', quality: 'poor', note: null },
      }),
    );

    expect(data.reviewNote).toBe('Photo poor. Confidence high.');
  });

  it('adds no second period after a note that already ends with one', () => {
    const data = map(
      makeProduct({
        photo: {
          image: 'images/omega-3.webp',
          quality: 'check',
          note: 'Pharmaceutical box.',
        },
      }),
    );

    expect(data.reviewNote).toBe(
      'Photo check: Pharmaceutical box. Confidence high.',
    );
  });

  it('keeps only the catalog note when nothing is flagged, and writes none when there is none', () => {
    const noted = map(
      makeProduct({ reviewNote: 'Catalog note.', notes: 'Not shown.' }),
    );
    const clean = map(makeProduct({ notes: 'Not shown either.' }));

    expect(noted.reviewNote).toBe('Catalog note.');
    expect(clean).not.toHaveProperty('reviewNote');
  });
});

describe('mapCategory', () => {
  it('maps the accent and the icon of the design system', () => {
    expect(
      mapCategory({
        handle: 'vitaminas-para-ninos',
        title: 'Vitaminas para Niños',
        order: 10,
      }),
    ).toEqual({
      title: 'Vitaminas para Niños',
      skuCode: 'KID',
      order: 10,
      accent: 'accent-1',
      icon: 'smile',
    });
    expect(
      mapCategory({
        handle: 'cuidado-femenino',
        title: 'Cuidado Femenino',
        order: 12,
      }),
    ).toMatchObject({ accent: 'accent-2', icon: 'heart' });
    expect(
      mapCategory({
        handle: 'potencia-masculina',
        title: 'Potencia Masculina',
        order: 13,
      }),
    ).toMatchObject({ accent: 'accent-3', icon: 'shield' });
  });

  it('gives the other categories the default accent and their own icon', () => {
    expect(
      mapCategory({ handle: 'proteinas', title: 'Proteínas', order: 1 }),
    ).toEqual({
      title: 'Proteínas',
      skuCode: 'PRO',
      order: 1,
      accent: 'default',
      icon: 'dumbbell',
    });
  });

  it('fails on a category the mapping does not know', () => {
    const run = () =>
      mapCategory({ handle: 'nueva', title: 'Nueva', order: 14 });

    expect(errorMessage(run)).toBe(
      'Unknown category "nueva": add it to CATEGORY_SPECS and to sku-scheme.md',
    );
  });

  it('gives every category in sku-scheme.md the code the scheme gives it', () => {
    const scheme = readFileSync(
      path.join(repoRoot, 'docs/handoff/catalog/sku-scheme.md'),
      'utf8',
    );
    const rows = [...scheme.matchAll(/^\| ([A-Z]{3}) \| ([a-z-]+) \|/gm)];

    expect(rows).toHaveLength(13);
    for (const [, code, handle] of rows)
      expect(
        mapCategory({ handle: handle ?? '', title: '', order: 0 }).skuCode,
      ).toBe(code);
  });
});

describe('renderProduct and renderCategory', () => {
  it('writes the frontmatter in the field order of the schema, with the body after a blank line', () => {
    const entry = mapProduct(
      makeProduct({
        handle: 'whey-protein',
        title: 'Whey Protein',
        category: { handle: 'proteinas', title: 'Proteínas' },
        sku: 'BFP-PRO-001',
        flavors: ['Chocolate', 'Oreo'],
        benefits: ['Desarrollo muscular'],
        size: '4 lb',
        servings: 60,
        price: 45,
        variantSkus: [
          { type: 'flavor', name: 'Chocolate', sku: 'BFP-PRO-001-CHO' },
          { type: 'flavor', name: 'Oreo', sku: 'BFP-PRO-001-ORE' },
        ],
        photo: {
          image: 'images/whey-protein.webp',
          quality: 'ok',
          note: null,
        },
        catalogPage: 2,
        extraCopy: 'Escoge sabor.',
      }),
      { order: 1, featured: true },
    );

    expect(renderProduct(entry)).toBe(`---
title: "Whey Protein"
sku: "BFP-PRO-001"
images:
  - src: "../../assets/products/whey-protein.webp"
    alt: "Whey Protein"
variants:
  - id: "bfp-pro-001-cho"
    sku: "BFP-PRO-001-CHO"
    title: "Chocolate"
    price:
      amount: 45
      currency: "USD"
  - id: "bfp-pro-001-ore"
    sku: "BFP-PRO-001-ORE"
    title: "Oreo"
    price:
      amount: 45
      currency: "USD"
categories:
  - "proteinas"
order: 1
brand: "Monverd"
size: "4 lb"
servings: 60
benefits:
  - "Desarrollo muscular"
includes: []
isCombo: false
featured: true
variantKind: "flavor"
catalogPage: 2
---

Escoge sabor.
`);
  });

  it('writes no body and no blank line when the product has no extraCopy', () => {
    const text = renderProduct(
      mapProduct(makeProduct(), { order: 1, featured: false }),
    );

    expect(text.endsWith('catalogPage: 9\n---\n')).toBe(true);
  });

  it('quotes a text with quotes and backslashes so that it reads back as the same text', () => {
    const text = renderProduct(
      mapProduct(makeProduct({ benefits: ['Dice "sí" \\ no'] }), {
        order: 1,
        featured: false,
      }),
    );

    expect(text).toContain('  - "Dice \\"sí\\" \\\\ no"\n');
  });

  it('writes a category file as YAML', () => {
    expect(
      renderCategory(
        mapCategory({
          handle: 'vitaminas-para-ninos',
          title: 'Vitaminas para Niños',
          order: 10,
        }),
      ),
    ).toBe(`title: "Vitaminas para Niños"
skuCode: "KID"
order: 10
accent: "accent-1"
icon: "smile"
`);
  });
});

describe('planCatalog', () => {
  it('plans one product file per product and one category file per category, and the photos', () => {
    const plan = planCatalog(makeCatalog([makeProduct()]), ['Omega 3']);

    expect(plan.files.map((f) => f.path)).toEqual([
      'src/content/products/omega-3.md',
      'src/content/categories/suplementos-y-vitaminas.yaml',
      'src/content/categories/proteinas.yaml',
    ]);
    expect(plan.photos).toEqual(['omega-3']);
  });

  it('marks as featured only the products whose title is in the list', () => {
    const catalog = makeCatalog([
      makeProduct(),
      makeProduct({
        handle: 'magnesio',
        title: 'Citrato de Magnesio',
        sku: 'BFP-SUP-002',
        photo: { image: 'images/magnesio.webp', quality: 'ok', note: null },
      }),
    ]);
    const plan = planCatalog(catalog, ['Omega 3']);
    const featured = plan.files
      .filter((f) => f.path.startsWith('src/content/products/'))
      .map((f) => [f.path, f.content.includes('\nfeatured: true\n')]);

    expect(featured).toEqual([
      ['src/content/products/omega-3.md', true],
      ['src/content/products/magnesio.md', false],
    ]);
  });

  it('fails when a featured title matches no product', () => {
    const run = () => planCatalog(makeCatalog([makeProduct()]), ['Nope']);

    expect(errorMessage(run)).toBe(
      'Featured title "Nope" matches 0 products, expected 1',
    );
  });

  it('fails when a featured title matches two products', () => {
    const run = () =>
      planCatalog(
        makeCatalog([
          makeProduct(),
          makeProduct({
            handle: 'omega-3-copia',
            sku: 'BFP-SUP-002',
            photo: {
              image: 'images/omega-3-copia.webp',
              quality: 'ok',
              note: null,
            },
          }),
        ]),
        ['Omega 3'],
      );

    expect(errorMessage(run)).toBe(
      'Featured title "Omega 3" matches 2 products, expected 1',
    );
  });

  it('fails on two products with the same handle, or the same SKU', () => {
    const sameHandle = () =>
      planCatalog(
        makeCatalog([makeProduct(), makeProduct({ sku: 'BFP-SUP-002' })]),
        [],
      );
    const sameSku = () =>
      planCatalog(
        makeCatalog([
          makeProduct(),
          makeProduct({
            handle: 'otro',
            photo: { image: 'images/otro.webp', quality: 'ok', note: null },
          }),
        ]),
        [],
      );

    expect(errorMessage(sameHandle)).toBe('Duplicate product handle "omega-3"');
    expect(errorMessage(sameSku)).toBe('Duplicate product SKU BFP-SUP-001');
  });

  it('fails when a product names a category that is not in the catalog', () => {
    const catalog = makeCatalog([makeProduct()]);
    const run = () =>
      planCatalog(
        {
          ...catalog,
          categories: [{ handle: 'proteinas', title: 'Proteínas', order: 1 }],
        },
        [],
      );

    expect(errorMessage(run)).toBe(
      'omega-3: category suplementos-y-vitaminas is not in the catalog',
    );
  });
});

describe('the real catalog', () => {
  const loadCatalog = () =>
    catalogSchema.parse(
      JSON.parse(
        readFileSync(
          path.join(repoRoot, 'docs/handoff/catalog/products.json'),
          'utf8',
        ),
      ),
    );

  it('plans 108 products, 13 categories and 108 photos, with the 8 featured products', () => {
    const plan = planCatalog(loadCatalog());
    const productFiles = plan.files.filter((f) =>
      f.path.startsWith('src/content/products/'),
    );
    const categoryFiles = plan.files.filter((f) =>
      f.path.startsWith('src/content/categories/'),
    );

    expect(productFiles).toHaveLength(108);
    expect(categoryFiles).toHaveLength(13);
    expect(plan.photos).toHaveLength(108);
    expect(
      productFiles
        .filter((f) => f.content.includes('\nfeatured: true\n'))
        .map((f) => path.basename(f.path, '.md'))
        .sort(),
    ).toEqual([
      'ashwagandha-ksm-66',
      'colageno-capsulas',
      'combo-gluteos-con-obsequio',
      'creatina-monohidratada',
      'gomitas-vinagre-de-manzana',
      'mass-gainer',
      'omega-3',
      'whey-protein',
    ]);
    expect(FEATURED_TITLES).toHaveLength(8);
  });

  it('writes no "Mönverd" with the umlaut', () => {
    const plan = planCatalog(loadCatalog());

    expect(
      plan.files.filter((f) => f.content.normalize('NFC').includes('Mönverd')),
    ).toEqual([]);
  });
});

describe('applyCatalog', () => {
  function oneProductPlan() {
    return planCatalog(makeCatalog([makeProduct()]), ['Omega 3']);
  }

  it('writes the plan, copies the photos, removes the demo files, and changes nothing on a second run', () => {
    const root = tempDir();
    const photos = tempDir();
    writeFile(root, 'src/content/products/focus-cap.md', 'demo\n');
    writeFile(root, 'src/content/categories/apparel.yaml', 'demo\n');
    writeFile(root, 'src/assets/products/focus-cap.jpg', 'demo');
    writeFile(root, 'src/assets/products/hero.jpg', 'demo');
    writeFile(root, 'src/data/settings/sku.json', '{"prefix":"BFP"}\n');
    writeFile(photos, 'omega-3.webp', 'photo omega');

    const first = applyCatalog(root, oneProductPlan(), photos);
    const second = applyCatalog(root, oneProductPlan(), photos);

    expect(first).toEqual({
      written: 3,
      copied: 1,
      removed: [
        'src/content/products/focus-cap.md',
        'src/content/categories/apparel.yaml',
      ],
    });
    expect(second).toEqual({ written: 0, copied: 0, removed: [] });
    expect(
      readFileSync(path.join(root, 'src/assets/products/omega-3.webp'), 'utf8'),
    ).toBe('photo omega');
    expect(
      readFileSync(path.join(root, 'src/content/products/omega-3.md'), 'utf8'),
    ).toContain('title: "Omega 3"');
    expect(
      readFileSync(path.join(root, 'src/data/settings/sku.json'), 'utf8'),
    ).toBe('{"prefix":"BFP"}\n');
  });

  it('removes only .md, .yaml and .webp files from the managed folders', () => {
    const root = tempDir();
    const photos = tempDir();
    writeFile(photos, 'omega-3.webp', 'photo omega');
    const removed = [
      'src/content/products/demo.md',
      'src/content/categories/demo.yaml',
      'src/assets/products/demo.webp',
    ];
    const kept = [
      'src/content/products/demo.txt',
      'src/content/products/demo.md.bak',
      'src/content/products/.md',
      'src/content/categories/demo.yml',
      'src/content/categories/demo.json',
      'src/assets/products/demo.jpg',
      'src/assets/products/demo.webp.tmp',
      'src/assets/products/nested/demo.webp',
      'src/content/pages/about.md',
    ];
    for (const file of [...removed, ...kept]) writeFile(root, file, 'demo\n');

    const result = applyCatalog(root, oneProductPlan(), photos);

    expect(result.removed).toEqual(removed);
    expect(removed.filter((file) => existsSync(path.join(root, file)))).toEqual(
      [],
    );
    expect(kept.filter((file) => !existsSync(path.join(root, file)))).toEqual(
      [],
    );
  });

  it('stops before writing anything when a photo is missing', () => {
    const root = tempDir();
    const photos = tempDir();
    writeFile(root, 'src/content/products/focus-cap.md', 'demo\n');

    const run = () => applyCatalog(root, oneProductPlan(), photos);

    expect(errorMessage(run)).toBe(
      `Photos not found in ${photos}: omega-3.webp`,
    );
    expect(
      readFileSync(
        path.join(root, 'src/content/products/focus-cap.md'),
        'utf8',
      ),
    ).toBe('demo\n');
    expect(() =>
      readFileSync(path.join(root, 'src/content/products/omega-3.md')),
    ).toThrow();
  });
});

describe('assertCleanWorkingTree', () => {
  function gitRepo(): string {
    const dir = tempDir();
    execFileSync('git', ['init', '-q'], { cwd: dir, stdio: 'ignore' });
    return dir;
  }

  it('passes in a git repository with no changes', () => {
    expect(() => assertCleanWorkingTree(gitRepo())).not.toThrow();
  });

  it('refuses when a file is changed or untracked', () => {
    const repo = gitRepo();
    writeFile(repo, 'src/content/products/omega-3.md', 'demo\n');

    expect(errorMessage(() => assertCleanWorkingTree(repo))).toBe(
      'The git working tree has changes: commit or stash them first, or pass --force',
    );
  });

  it('refuses a folder that git cannot read', () => {
    const dir = tempDir();

    expect(errorMessage(() => assertCleanWorkingTree(dir))).toBe(
      `Cannot read the git status of ${dir}: run the import inside the repository, or pass --force`,
    );
  });
});

describe('parseArgs', () => {
  it('reads the photos folder from --photos, and the catalog from the repo by default', () => {
    expect(parseArgs(['--photos', 'fotos'], {}, repoRoot)).toEqual({
      catalogPath: path.join(repoRoot, 'docs/handoff/catalog/products.json'),
      photosDir: path.resolve('fotos'),
      force: false,
    });
  });

  it('reads --force in any place among the other flags', () => {
    expect(
      parseArgs(['--photos', 'fotos', '--force'], {}, repoRoot).force,
    ).toBe(true);
    expect(parseArgs(['--force', '--photos', 'fotos'], {}, repoRoot)).toEqual({
      catalogPath: path.join(repoRoot, 'docs/handoff/catalog/products.json'),
      photosDir: path.resolve('fotos'),
      force: true,
    });
  });

  it('takes the photos folder from BIOFITPRO_PHOTOS, and --photos wins over it', () => {
    expect(parseArgs([], { BIOFITPRO_PHOTOS: 'env' }, repoRoot).photosDir).toBe(
      path.resolve('env'),
    );
    expect(
      parseArgs(['--photos', 'fotos'], { BIOFITPRO_PHOTOS: 'env' }, repoRoot)
        .photosDir,
    ).toBe(path.resolve('fotos'));
  });

  it('reads another catalog from --catalog', () => {
    expect(
      parseArgs(['--photos', 'f', '--catalog', 'otro.json'], {}, repoRoot)
        .catalogPath,
    ).toBe(path.resolve(repoRoot, 'otro.json'));
  });

  it('fails without a photos folder', () => {
    expect(errorMessage(() => parseArgs([], {}, repoRoot))).toBe(
      'Give the photos folder: npm run import:catalog -- --photos <folder>, or set BIOFITPRO_PHOTOS',
    );
  });

  it('fails on an unknown flag, and on a flag without its value', () => {
    expect(errorMessage(() => parseArgs(['--nope', 'x'], {}, repoRoot))).toBe(
      'Unknown or incomplete argument "--nope"',
    );
    expect(errorMessage(() => parseArgs(['--photos'], {}, repoRoot))).toBe(
      'Unknown or incomplete argument "--photos"',
    );
  });
});

describe('parseOptions', () => {
  it('reads every flag and switch, and defaults the rest', () => {
    expect(parseOptions([])).toEqual({
      photos: undefined,
      catalog: undefined,
      force: false,
      overwriteCmsEdits: false,
      dryRun: false,
    });
    expect(
      parseOptions([
        '--dry-run',
        '--photos',
        'fotos',
        '--overwrite-cms-edits',
        '--catalog',
        'otro.json',
        '--force',
      ]),
    ).toEqual({
      photos: 'fotos',
      catalog: 'otro.json',
      force: true,
      overwriteCmsEdits: true,
      dryRun: true,
    });
  });

  it('reads each switch alone', () => {
    expect(parseOptions(['--force'])).toMatchObject({
      force: true,
      overwriteCmsEdits: false,
      dryRun: false,
    });
    expect(parseOptions(['--overwrite-cms-edits'])).toMatchObject({
      force: false,
      overwriteCmsEdits: true,
      dryRun: false,
    });
    expect(parseOptions(['--dry-run'])).toMatchObject({
      force: false,
      overwriteCmsEdits: false,
      dryRun: true,
    });
  });

  it('fails on a near miss of a switch name', () => {
    for (const flag of ['--dryrun', '--overwrite', '--dry-run=true'])
      expect(errorMessage(() => parseOptions([flag]))).toBe(
        `Unknown or incomplete argument "${flag}"`,
      );
  });
});

describe('readCatalogSource', () => {
  const configIn = (content: string): string => {
    const dir = tempDir();
    writeFile(dir, 'import-catalog.config.json', content);
    return path.join(dir, 'import-catalog.config.json');
  };

  it.each(['cms', 'import'] as const)('reads "%s"', (source) => {
    expect(
      readCatalogSource(configIn(`{ "catalogSource": "${source}" }\n`)),
    ).toBe(source);
  });

  it('fails when the file is missing', () => {
    const file = path.join(tempDir(), 'import-catalog.config.json');

    expect(errorMessage(() => readCatalogSource(file))).toBe(
      `Cannot read ${file}: create it with { "catalogSource": "cms" } or { "catalogSource": "import" }`,
    );
  });

  it('fails when the file is not JSON', () => {
    const file = configIn('catalogSource: cms');

    expect(errorMessage(() => readCatalogSource(file))).toBe(
      `${file} is not valid JSON`,
    );
  });

  it.each([
    '{ "catalogSource": "both" }',
    '{ "catalogSource": "CMS" }',
    '{ "catalogSource": "cms " }',
    '{ "catalogSource": "__proto__" }',
    '{ "catalogSource": "constructor" }',
    '{ "catalogSource": null }',
    '{ "catalogSource": true }',
    '{ "catalogSource": ["cms"] }',
    '{ "source": "cms" }',
    '{}',
    '[]',
    'null',
    '"cms"',
  ])('fails on the value %s', (content) => {
    const file = configIn(content);

    expect(errorMessage(() => readCatalogSource(file))).toBe(
      `${file}: "catalogSource" must be "cms" or "import"`,
    );
  });

  it('reads "cms" from the committed config', () => {
    expect(
      readCatalogSource(
        path.join(repoRoot, 'scripts/import-catalog.config.json'),
      ),
    ).toBe('cms');
  });
});

describe('planChanges and describeChanges', () => {
  it('lists what is new or different, and what is not named, and nothing else', () => {
    const root = tempDir();
    const photos = tempDir();
    const plan = planCatalog(makeCatalog([makeProduct()]), ['Omega 3']);
    const omega = plan.files.find(
      (f) => f.path === 'src/content/products/omega-3.md',
    );
    writeFile(photos, 'omega-3.webp', 'photo omega');
    writeFile(root, 'src/content/products/omega-3.md', 'edited in the CMS\n');
    writeFile(root, 'src/content/products/new-in-cms.md', 'cms\n');
    writeFile(root, 'src/assets/products/omega-3.webp', 'photo omega');
    writeFile(root, 'src/content/products/notes.txt', 'kept\n');
    for (const file of plan.files.filter(
      (f) => f.path !== 'src/content/products/omega-3.md',
    ))
      writeFile(root, file.path, file.content);

    const changes = planChanges(root, plan, photos);

    expect(changes).toEqual({
      write: [omega],
      copy: [],
      remove: ['src/content/products/new-in-cms.md'],
    });
    expect(describeChanges(changes)).toEqual([
      'write src/content/products/omega-3.md',
      'delete src/content/products/new-in-cms.md',
      '1 files to write, 0 photos to copy, 1 files to delete.',
    ]);
  });

  it('lists a photo that is missing or different, and writes nothing', () => {
    const root = tempDir();
    const photos = tempDir();
    writeFile(photos, 'omega-3.webp', 'new photo');
    writeFile(root, 'src/assets/products/omega-3.webp', 'old photo');

    const changes = planChanges(
      root,
      planCatalog(makeCatalog([makeProduct()]), ['Omega 3']),
      photos,
    );

    expect(changes.copy).toEqual(['omega-3']);
    expect(describeChanges({ ...changes, write: [], remove: [] })).toEqual([
      'copy src/assets/products/omega-3.webp',
      '0 files to write, 1 photos to copy, 0 files to delete.',
    ]);
    expect(
      readFileSync(path.join(root, 'src/assets/products/omega-3.webp'), 'utf8'),
    ).toBe('old photo');
  });

  it('fails when a photo is missing, as the import does', () => {
    const photos = tempDir();

    expect(
      errorMessage(() =>
        planChanges(
          tempDir(),
          planCatalog(makeCatalog([makeProduct()]), ['Omega 3']),
          photos,
        ),
      ),
    ).toBe(`Photos not found in ${photos}: omega-3.webp`);
  });
});

describe('runImport', () => {
  // The real catalog with a stand-in photo for each of its products; the repo is a temp folder.
  const catalogFile = path.join(repoRoot, 'docs/handoff/catalog/products.json');
  const handles = (): string[] =>
    catalogSchema
      .parse(JSON.parse(readFileSync(catalogFile, 'utf8')))
      .products.map((p) => p.handle);

  function setup(source: string | undefined) {
    const root = tempDir();
    const photos = tempDir();
    if (source !== undefined)
      writeFile(
        root,
        'scripts/import-catalog.config.json',
        `{ "catalogSource": "${source}" }\n`,
      );
    for (const handle of handles())
      writeFile(photos, `${handle}.webp`, `photo ${handle}`);
    // What the CMS owner has done: edited a product, added a product and a photo.
    writeFile(root, 'src/content/products/omega-3.md', 'edited in the CMS\n');
    writeFile(root, 'src/content/products/new-in-cms.md', 'cms\n');
    writeFile(root, 'src/assets/products/new-in-cms.webp', 'cms photo');
    writeFile(root, 'src/data/settings/sku.json', '{"prefix":"BFP"}\n');
    return {
      root,
      args: ['--photos', photos, '--catalog', catalogFile],
    };
  }

  /** Every file under `root` with its content, to compare before and after. */
  function snapshot(root: string): Record<string, string> {
    return Object.fromEntries(
      readdirSync(root, { recursive: true, encoding: 'utf8' })
        .map((name) => name.replaceAll('\\', '/'))
        .filter((name) => statSync(path.join(root, name)).isFile())
        .sort()
        .map((name) => [name, readFileSync(path.join(root, name), 'utf8')]),
    );
  }

  function run(root: string, args: string[]) {
    const lines: string[] = [];
    runImport(args, {}, root, (line) => lines.push(line));
    return lines;
  }

  it.each([[[]], [['--force']]])(
    'stops in cms mode with %j and writes and deletes nothing',
    (extra) => {
      const { root, args } = setup('cms');
      const before = snapshot(root);

      const message = errorMessage(() => run(root, [...args, ...extra]));

      expect(message).toBe(CMS_REFUSAL);
      expect(snapshot(root)).toEqual(before);
    },
  );

  it('reports a misspelled flag in cms mode and writes nothing', () => {
    const { root, args } = setup('cms');
    const before = snapshot(root);

    expect(
      errorMessage(() => run(root, [...args, '--overwrite-cms-edit'])),
    ).toBe('Unknown or incomplete argument "--overwrite-cms-edit"');
    expect(snapshot(root)).toEqual(before);
  });

  it('says the catalog is edited in the CMS even before the photos folder is given', () => {
    const { root } = setup('cms');

    expect(errorMessage(() => run(root, []))).toMatch(
      /^The catalog source is "cms": /,
    );
  });

  it('lists the files it will change and delete, then runs, with --overwrite-cms-edits', () => {
    const { root, args } = setup('cms');
    const listedWhileCmsFileExisted: boolean[] = [];
    const lines: string[] = [];

    runImport(
      [...args, '--overwrite-cms-edits', '--force'],
      {},
      root,
      (line) => {
        lines.push(line);
        listedWhileCmsFileExisted.push(
          existsSync(path.join(root, 'src/content/products/new-in-cms.md')),
        );
      },
    );

    expect(lines).toHaveLength(121 + 108 + 2 + 1 + 1);
    expect(lines[0]).toMatch(/^write src\/content\/products\//);
    expect(lines).toContain('write src/content/products/omega-3.md');
    expect(lines).toContain('delete src/content/products/new-in-cms.md');
    expect(lines).toContain('delete src/assets/products/new-in-cms.webp');
    expect(lines.at(-2)).toBe(
      '121 files to write, 108 photos to copy, 2 files to delete.',
    );
    expect(lines.at(-1)).toBe(
      '108 products, 13 categories: 121 files written, 108 photos copied, 2 files removed (not in the catalog): src/content/products/new-in-cms.md, src/assets/products/new-in-cms.webp.',
    );
    // The whole list came out before the first file was touched; the summary came after.
    expect(listedWhileCmsFileExisted).toEqual([
      ...Array<boolean>(lines.length - 1).fill(true),
      false,
    ]);
    expect(
      readFileSync(path.join(root, 'src/content/products/omega-3.md'), 'utf8'),
    ).toContain('title: "Omega 3"');
    expect(
      readFileSync(path.join(root, 'src/data/settings/sku.json'), 'utf8'),
    ).toBe('{"prefix":"BFP"}\n');
  });

  it('refuses an overwrite on a git working tree it cannot read, unless --force', () => {
    const { root, args } = setup('cms');
    const before = snapshot(root);

    expect(
      errorMessage(() => run(root, [...args, '--overwrite-cms-edits'])),
    ).toBe(
      `Cannot read the git status of ${root}: run the import inside the repository, or pass --force`,
    );
    expect(snapshot(root)).toEqual(before);
  });

  it.each(['cms', 'import'])(
    'writes and deletes nothing with --dry-run in %s mode, and needs no clean tree',
    (source) => {
      const { root, args } = setup(source);
      const before = snapshot(root);

      const lines = run(root, [...args, '--dry-run']);

      expect(snapshot(root)).toEqual(before);
      expect(lines).toHaveLength(121 + 108 + 2 + 1 + 1);
      expect(lines.at(-3)).toBe('delete src/assets/products/new-in-cms.webp');
      expect(lines.at(-2)).toBe(
        '121 files to write, 108 photos to copy, 2 files to delete.',
      );
      expect(lines.at(-1)).toBe(
        source === 'cms'
          ? 'Dry run: nothing was changed. The catalog source is "cms", so a real run needs --overwrite-cms-edits.'
          : 'Dry run: nothing was changed.',
      );
    },
  );

  it('prints the same list for a dry run in both modes', () => {
    const cms = run(setup('cms').root, [...setup('cms').args, '--dry-run']);
    const imp = run(setup('import').root, [
      ...setup('import').args,
      '--dry-run',
    ]);

    expect(cms.slice(0, -1)).toEqual(imp.slice(0, -1));
  });

  it('in import mode runs as before: no list, one summary line', () => {
    const { root, args } = setup('import');

    const lines = run(root, [...args, '--force']);

    expect(lines).toEqual([
      '108 products, 13 categories: 121 files written, 108 photos copied, 2 files removed (not in the catalog): src/content/products/new-in-cms.md, src/assets/products/new-in-cms.webp.',
    ]);
    expect(
      existsSync(path.join(root, 'src/content/products/new-in-cms.md')),
    ).toBe(false);
    expect(existsSync(path.join(root, 'src/content/products/omega-3.md'))).toBe(
      true,
    );
  });

  it('names one removed file in the singular', () => {
    const { root, args } = setup('import');
    rmSync(path.join(root, 'src/assets/products/new-in-cms.webp'));

    const lines = run(root, [...args, '--force']);

    expect(lines).toEqual([
      '108 products, 13 categories: 121 files written, 108 photos copied, 1 file removed (not in the catalog): src/content/products/new-in-cms.md.',
    ]);
  });

  it('says 0 files removed when the folders hold only catalog files', () => {
    const { root, args } = setup('import');
    rmSync(path.join(root, 'src/content/products/new-in-cms.md'));
    rmSync(path.join(root, 'src/assets/products/new-in-cms.webp'));

    const lines = run(root, [...args, '--force']);

    expect(lines).toEqual([
      '108 products, 13 categories: 121 files written, 108 photos copied, 0 files removed.',
    ]);
  });

  it('in import mode still refuses a git working tree it cannot read, unless --force', () => {
    const { root, args } = setup('import');
    const before = snapshot(root);

    expect(errorMessage(() => run(root, args))).toBe(
      `Cannot read the git status of ${root}: run the import inside the repository, or pass --force`,
    );
    expect(snapshot(root)).toEqual(before);
  });

  it.each([
    ['both', '"both"'],
    ['', '""'],
  ])(
    'fails on the catalog source "%s", in every mode, and writes nothing',
    (value) => {
      const { root, args } = setup(value);
      const before = snapshot(root);
      const file = path.join(root, 'scripts/import-catalog.config.json');

      for (const extra of [[], ['--dry-run'], ['--overwrite-cms-edits']])
        expect(errorMessage(() => run(root, [...args, ...extra]))).toBe(
          `${file}: "catalogSource" must be "cms" or "import"`,
        );
      expect(snapshot(root)).toEqual(before);
    },
  );

  it('fails when there is no config file, and writes nothing', () => {
    const { root, args } = setup(undefined);
    const before = snapshot(root);

    expect(errorMessage(() => run(root, [...args, '--force']))).toBe(
      `Cannot read ${path.join(root, 'scripts/import-catalog.config.json')}: create it with { "catalogSource": "cms" } or { "catalogSource": "import" }`,
    );
    expect(snapshot(root)).toEqual(before);
  });

  it('fails on an unknown flag after the source check', () => {
    const { root, args } = setup('import');

    expect(errorMessage(() => run(root, [...args, '--nope']))).toBe(
      'Unknown or incomplete argument "--nope"',
    );
  });
});

describe('runCli', () => {
  const catalogFile = path.join(repoRoot, 'docs/handoff/catalog/products.json');

  function configIn(root: string, source: string): void {
    writeFile(root, 'scripts/import-catalog.config.json', source);
  }

  it('prints the summary and returns 0 when the import runs', () => {
    const root = tempDir();
    const photos = tempDir();
    configIn(root, '{ "catalogSource": "import" }\n');
    const handles = catalogSchema
      .parse(JSON.parse(readFileSync(catalogFile, 'utf8')))
      .products.map((p) => p.handle);
    for (const handle of handles)
      writeFile(photos, `${handle}.webp`, `photo ${handle}`);
    const logged: string[] = [];
    const failed: string[] = [];

    const code = runCli(
      ['--photos', photos, '--catalog', catalogFile, '--force'],
      {},
      root,
      (line) => logged.push(line),
      (line) => failed.push(line),
    );

    expect(code).toBe(0);
    expect(failed).toEqual([]);
    expect(logged).toEqual([
      '108 products, 13 categories: 121 files written, 108 photos copied, 0 files removed.',
    ]);
  });

  it('prints one line and returns 1 when something other than an Error is thrown', () => {
    const root = tempDir();
    const photos = tempDir();
    configIn(root, '{ "catalogSource": "import" }\n');
    const handles = catalogSchema
      .parse(JSON.parse(readFileSync(catalogFile, 'utf8')))
      .products.map((p) => p.handle);
    for (const handle of handles)
      writeFile(photos, `${handle}.webp`, `photo ${handle}`);
    const failed: string[] = [];

    const code = runCli(
      ['--photos', photos, '--catalog', catalogFile, '--force'],
      {},
      root,
      () => {
        throw 'sin conexión';
      },
      (line) => failed.push(line),
    );

    expect(code).toBe(1);
    expect(failed).toEqual(['import:catalog: sin conexión']);
  });

  it('prints one line and returns 1 for a refusal, and writes nothing', () => {
    const root = tempDir();
    configIn(root, '{ "catalogSource": "cms" }\n');
    const logged: string[] = [];
    const failed: string[] = [];

    const code = runCli(
      ['--photos', tempDir()],
      {},
      root,
      (line) => logged.push(line),
      (line) => failed.push(line),
    );

    expect(code).toBe(1);
    expect(logged).toEqual([]);
    expect(failed).toEqual([`import:catalog: ${CMS_REFUSAL}`]);
    expect(existsSync(path.join(root, 'src'))).toBe(false);
  });

  it('prints one line and returns 1 for a bad config', () => {
    const root = tempDir();
    configIn(root, '{ "catalogSource": "both" }\n');
    const failed: string[] = [];

    const code = runCli(
      ['--photos', tempDir()],
      {},
      root,
      () => {},
      (line) => failed.push(line),
    );

    expect(code).toBe(1);
    expect(failed).toEqual([
      `import:catalog: ${path.join(root, 'scripts/import-catalog.config.json')}: "catalogSource" must be "cms" or "import"`,
    ]);
  });

  it('exits 1 from the command line with one line of error and no stack trace', () => {
    const result = spawnSync(
      process.execPath,
      [path.join(repoRoot, 'scripts/import-biofitpro-catalog.ts')],
      {
        cwd: repoRoot,
        encoding: 'utf8',
        env: { ...process.env, BIOFITPRO_PHOTOS: '' },
      },
    );

    expect(result.status).toBe(1);
    expect(result.stdout).toBe('');
    const lines = result.stderr.trimEnd().split('\n');
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^import:catalog: /);
  });
});

describe('the site source', () => {
  it('has no "Mönverd" (with the umlaut) in src/', () => {
    const scanned: string[] = [];
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const file = path.join(dir, name);
        if (statSync(file).isDirectory()) {
          walk(file);
          continue;
        }
        scanned.push(file);
        if (readFileSync(file, 'utf8').normalize('NFC').includes('Mönverd'))
          offenders.push(path.relative(repoRoot, file));
      }
    };

    walk(path.join(repoRoot, 'src'));

    expect(scanned.length).toBeGreaterThan(0);
    expect(offenders).toEqual([]);
  });
});
