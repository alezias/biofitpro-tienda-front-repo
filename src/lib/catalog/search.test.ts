import { describe, expect, it, vi } from 'vitest';
import type { Product } from '../commerce/types';
import {
  buildSearchEntry,
  buildSearchIndex,
  categoryTitles,
  isSearchQuery,
  matchesSearchText,
  normalize,
  prepareSearch,
  SEARCH_MAX_RESULTS,
  SEARCH_MIN_CHARS,
  SEARCH_THUMBNAIL_WIDTH,
  type SearchEntry,
  searchEntries,
  searchFromQuery,
  searchText,
  withSearchQuery,
} from './search';

const usd = (amount: number) => ({ amount, currency: 'USD' });

const makeProduct = (over: Partial<Product> = {}): Product => ({
  id: 'p1',
  handle: 'whey-gold',
  title: 'Whey Gold',
  sku: 'BFP-PRO-001',
  description: 'A long description that the search never reads',
  images: [],
  price: usd(15),
  variants: [
    {
      id: 'v1',
      sku: 'BFP-PRO-001',
      title: 'Default',
      price: usd(15),
      available: true,
    },
  ],
  tags: [],
  collectionHandles: [],
  benefits: ['Benefit text that the search never reads'],
  ...over,
});

const makeEntry = (
  title: string,
  over: Partial<SearchEntry> = {},
): SearchEntry => ({
  handle: normalize(title).replace(/ /g, '-'),
  title,
  brand: null,
  categories: [],
  tags: [],
  price: '$10.00',
  priceIsFrom: false,
  url: '/producto/x/',
  image: null,
  ...over,
});

/** The titles that a query finds, in order, from entries given in catalog order. */
const found = (entries: SearchEntry[], query: string): string[] =>
  searchEntries(prepareSearch(entries), query).map((entry) => entry.title);

describe('the design numbers', () => {
  it('searches from 2 characters, lists 6 results and asks for 112 px thumbnails', () => {
    expect(SEARCH_MIN_CHARS).toBe(2);
    expect(SEARCH_MAX_RESULTS).toBe(6);
    expect(SEARCH_THUMBNAIL_WIDTH).toBe(112);
  });
});

describe('normalize', () => {
  it.each([
    ['Proteína', 'proteina'],
    ['proteina', 'proteina'],
    ['PROTEÍNA', 'proteina'],
    ['Niños y Niñas', 'ninos y ninas'],
    ['ÁÉÍÓÚ ü', 'aeiou u'],
    ['  Whey   Gold!!  ', 'whey gold'],
    ['a-b_c/d.e', 'a b c d e'],
    ['100% natural', '100 natural'],
    ['Omega-3', 'omega 3'],
    ['(Kids) [Pack] \\ a&b <x>', 'kids pack a b x'],
    ['Ωmega Ж', 'ωmega ж'],
    ['', ''],
    ['   ', ''],
    ['!!! ???', ''],
    ['z', 'z'],
    ['0', '0'],
  ])('turns %j into %j', (text, expected) => {
    expect(normalize(text)).toBe(expected);
  });

  it('gives "Proteína" and "proteina" the same text', () => {
    expect(normalize('Proteína')).toBe(normalize('proteina'));
  });
});

describe('searchText', () => {
  it('joins the title, brand, categories and tags, normalized, in that order', () => {
    expect(
      searchText({
        title: 'Proteína Whey',
        brand: 'Herbalmax',
        categories: ['Proteínas', 'Suplementos y Vitaminas'],
        tags: ['Sin Azúcar'],
      }),
    ).toBe(
      'proteina whey herbalmax proteinas suplementos y vitaminas sin azucar',
    );
  });

  it.each([[undefined], [null], ['']])(
    'leaves a missing brand (%j) out without a double space',
    (brand) => {
      expect(
        searchText({
          title: 'Whey',
          brand,
          categories: ['Proteínas'],
          tags: ['x'],
        }),
      ).toBe('whey proteinas x');
    },
  );

  it('is the title alone for a product with nothing else', () => {
    expect(searchText({ title: 'Whey', categories: [], tags: [] })).toBe(
      'whey',
    );
  });

  it('is the same for a product and for its search entry', () => {
    const product = makeProduct({
      title: 'Whey Proteína',
      brand: 'Herbalmax',
      tags: ['Sin azúcar'],
      collectionHandles: ['proteinas'],
    });
    const categories = categoryTitles(product, [
      { handle: 'proteinas', title: 'Proteínas' },
    ]);
    const entry = buildSearchEntry(product, categories, null);
    expect(searchText(entry)).toBe(searchText({ ...product, categories }));
    expect(searchText(entry)).toBe(
      'whey proteina herbalmax proteinas sin azucar',
    );
  });
});

describe('isSearchQuery', () => {
  it.each([
    ['ab', true],
    ['abc', true],
    ['  ab ', true],
    ['a b', true],
    ['Pr', true],
    ['a', false],
    ['', false],
    ['  a  ', false],
    ['á', false],
    ['a!', false],
    ['!!', false],
    ['   ', false],
    ['()', false],
  ])('says %j is %s', (query, expected) => {
    expect(isSearchQuery(query)).toBe(expected);
  });
});

describe('matchesSearchText', () => {
  const text = 'whey protein herbalmax proteinas';

  it.each([
    ['prot'],
    ['whey prot'],
    ['protein whey'],
    ['wh'],
    ['PROTEÍNAS'],
    ['proteina'],
    ['whey protein herbalmax proteinas'],
    ['whey whey'],
  ])('matches the query %j', (query) => {
    expect(matchesSearchText(text, query)).toBe(true);
  });

  it.each([
    ['rotein'],
    ['whey xyz'],
    ['proteins'],
    ['whey proteinas x'],
    ['w'],
    [''],
    ['   '],
    ['('],
    ['\\'],
    ['.*'],
  ])('does not match the query %j', (query) => {
    expect(matchesSearchText(text, query)).toBe(false);
  });

  it('does not match an empty text', () => {
    expect(matchesSearchText('', 'wh')).toBe(false);
  });

  it('agrees with the search of the panel on every query', () => {
    const entries = [
      makeEntry('Whey Protein', {
        brand: 'Herbalmax',
        categories: ['Proteínas'],
      }),
      makeEntry('Creatina', { tags: ['Sin sabor'] }),
      makeEntry('Gomitas Kids', { categories: ['Vitaminas para Niños'] }),
    ];
    const index = prepareSearch(entries);
    const queries = [
      'whey',
      'herbal',
      'proteinas whey',
      'sabor',
      'ninos',
      'niñ vit',
      'kids gomitas',
      'zzz',
      'w',
      'whey creatina',
    ];
    for (const query of queries) {
      const panel = searchEntries(index, query).map((entry) => entry.title);
      const shop = entries
        .filter((entry) => matchesSearchText(searchText(entry), query))
        .map((entry) => entry.title);
      expect([...panel].sort()).toEqual([...shop].sort());
    }
  });
});

describe('categoryTitles', () => {
  const collections = [
    { handle: 'proteinas', title: 'Proteínas' },
    { handle: 'gomitas', title: 'Gomitas' },
    { handle: 'fibras', title: 'Fibras' },
  ];

  it('gives the titles of all the categories, in the order of the product list', () => {
    expect(
      categoryTitles(
        { collectionHandles: ['fibras', 'proteinas'] },
        collections,
      ),
    ).toEqual(['Fibras', 'Proteínas']);
  });

  it('gives nothing for a product with no categories', () => {
    expect(categoryTitles({ collectionHandles: [] }, collections)).toEqual([]);
  });

  it('skips a handle that names no category', () => {
    expect(
      categoryTitles(
        {
          collectionHandles: [
            'nope',
            'gomitas',
            '__proto__',
            'constructor',
            'toString',
          ],
        },
        collections,
      ),
    ).toEqual(['Gomitas']);
  });

  it('skips the frontpage collection of Shopify', () => {
    expect(
      categoryTitles({ collectionHandles: ['frontpage', 'gomitas'] }, [
        { handle: 'frontpage', title: 'Home page' },
        ...collections,
      ]),
    ).toEqual(['Gomitas']);
  });

  it('keeps a category whose handle only starts like the frontpage one', () => {
    expect(
      categoryTitles({ collectionHandles: ['frontpage-2'] }, [
        { handle: 'frontpage-2', title: 'Other' },
      ]),
    ).toEqual(['Other']);
  });
});

describe('buildSearchEntry', () => {
  it('shapes the entry exactly, with no description or benefits', () => {
    const product = makeProduct({
      handle: 'whey-gold',
      title: 'Whey Gold',
      brand: 'Herbalmax',
      tags: ['sin azúcar', 'vegano'],
      price: usd(15),
    });
    expect(
      buildSearchEntry(product, ['Proteínas', 'Ofertas'], '/_astro/x.webp'),
    ).toEqual({
      handle: 'whey-gold',
      title: 'Whey Gold',
      brand: 'Herbalmax',
      categories: ['Proteínas', 'Ofertas'],
      tags: ['sin azúcar', 'vegano'],
      price: '$15.00',
      priceIsFrom: false,
      url: '/producto/whey-gold/',
      image: '/_astro/x.webp',
    });
  });

  it.each([
    [undefined, null],
    ['', null],
    ['Herbalmax', 'Herbalmax'],
  ])('maps the brand %j to %j', (brand, expected) => {
    expect(buildSearchEntry(makeProduct({ brand }), [], null).brand).toBe(
      expected,
    );
  });

  it('keeps a missing image as null', () => {
    expect(buildSearchEntry(makeProduct(), [], null).image).toBeNull();
  });

  it.each([
    [12.5, '$12.50'],
    [15, '$15.00'],
    [0.5, '$0.50'],
  ])('prints the price %s as %s, as the cards do', (amount, price) => {
    expect(
      buildSearchEntry(makeProduct({ price: usd(amount) }), [], null).price,
    ).toBe(price);
  });

  it('marks "from" when the variants cost different amounts, as the cards do', () => {
    const variant = (id: string, amount: number) => ({
      id,
      sku: id,
      title: id,
      price: usd(amount),
      available: true,
    });
    const product = makeProduct({
      price: usd(10),
      variants: [variant('a', 10), variant('b', 14)],
    });
    expect(buildSearchEntry(product, [], null).priceIsFrom).toBe(true);
    expect(
      buildSearchEntry(
        makeProduct({
          price: usd(10),
          variants: [variant('a', 10), variant('b', 10)],
        }),
        [],
        null,
      ).priceIsFrom,
    ).toBe(false);
  });

  it('encodes the handle in the address, as the routes do', () => {
    expect(buildSearchEntry(makeProduct({ handle: 'a b' }), [], null).url).toBe(
      '/producto/a%20b/',
    );
  });

  it('copies the lists, so a later change of the product does not reach the entry', () => {
    const product = makeProduct({ tags: ['a'] });
    const categories = ['Cat'];
    const entry = buildSearchEntry(product, categories, null);
    product.tags.push('b');
    categories.push('Other');
    expect(entry.tags).toEqual(['a']);
    expect(entry.categories).toEqual(['Cat']);
  });
});

describe('buildSearchIndex', () => {
  const collections = [
    { handle: 'proteinas', title: 'Proteínas' },
    { handle: 'fibras', title: 'Fibras' },
  ];

  it('gives one entry per product, in catalog order, with every category title and the image from the callback', () => {
    const products = [
      makeProduct({
        handle: 'b',
        title: 'B',
        collectionHandles: ['proteinas', 'fibras'],
      }),
      makeProduct({ handle: 'a', title: 'A', collectionHandles: ['fibras'] }),
      makeProduct({ handle: 'c', title: 'C', collectionHandles: [] }),
    ];
    const imageUrlFor = vi.fn((product: Product) =>
      product.handle === 'c' ? null : `/img/${product.handle}.webp`,
    );
    const index = buildSearchIndex(products, collections, imageUrlFor);
    expect(
      index.map(({ handle, categories, image }) => ({
        handle,
        categories,
        image,
      })),
    ).toEqual([
      {
        handle: 'b',
        categories: ['Proteínas', 'Fibras'],
        image: '/img/b.webp',
      },
      { handle: 'a', categories: ['Fibras'], image: '/img/a.webp' },
      { handle: 'c', categories: [], image: null },
    ]);
    expect(imageUrlFor.mock.calls.map(([product]) => product)).toEqual(
      products,
    );
  });

  it('gives no entries for an empty catalog', () => {
    expect(buildSearchIndex([], collections, () => null)).toEqual([]);
  });
});

describe('prepareSearch', () => {
  it('works out the normalized title and the words of each field', () => {
    const entry = makeEntry('Proteína Whey', {
      brand: 'Herbal-Max',
      categories: ['Proteínas', 'Suplementos y Vitaminas'],
      tags: ['Sin Azúcar'],
    });
    expect(prepareSearch([entry])).toEqual([
      {
        entry,
        title: 'proteina whey',
        groups: [
          ['proteina', 'whey'],
          ['herbal', 'max'],
          ['proteinas', 'suplementos', 'y', 'vitaminas'],
          ['sin', 'azucar'],
        ],
      },
    ]);
  });

  it('gives an empty list for a missing brand and for no categories or tags', () => {
    const [item] = prepareSearch([makeEntry('Whey')]);
    expect(item?.groups).toEqual([['whey'], [], [], []]);
  });

  it('keeps the entries in the order given', () => {
    expect(
      prepareSearch([makeEntry('B'), makeEntry('A')]).map(
        (item) => item.entry.title,
      ),
    ).toEqual(['B', 'A']);
  });
});

describe('searchEntries', () => {
  describe('the words', () => {
    it('finds a product by the start of a title word', () => {
      expect(
        found([makeEntry('Whey Protein'), makeEntry('Creatina')], 'prot'),
      ).toEqual(['Whey Protein']);
    });

    it('does not find a product by the middle or the end of a word', () => {
      expect(found([makeEntry('Whey Protein')], 'rotein')).toEqual([]);
      expect(found([makeEntry('Whey Protein')], 'tein')).toEqual([]);
    });

    it('does not find a product when the query word is longer than the title word', () => {
      expect(found([makeEntry('Whey Protein')], 'proteins')).toEqual([]);
    });

    it('finds "Proteínas" by the singular "proteina", whatever the accents and case', () => {
      const entries = [makeEntry('Proteínas Whey'), makeEntry('Creatina')];
      expect(found(entries, 'proteina')).toEqual(['Proteínas Whey']);
      expect(found(entries, 'PROTEÍNA')).toEqual(['Proteínas Whey']);
      expect(found(entries, 'proteína')).toEqual(['Proteínas Whey']);
    });

    it('finds an accented title by an unaccented query and the reverse', () => {
      expect(found([makeEntry('Gomitas para Niños')], 'ninos')).toEqual([
        'Gomitas para Niños',
      ]);
      expect(found([makeEntry('Gomitas para Ninos')], 'niños')).toEqual([
        'Gomitas para Ninos',
      ]);
    });

    it('needs every token to start some word, in any order', () => {
      const entries = [
        makeEntry('Whey Protein Gold'),
        makeEntry('Whey Isolate'),
      ];
      expect(found(entries, 'gold whey')).toEqual(['Whey Protein Gold']);
      expect(found(entries, 'whey pro')).toEqual(['Whey Protein Gold']);
      expect(found(entries, 'whey iso gold')).toEqual([]);
    });

    it('lets two tokens start the same word', () => {
      expect(found([makeEntry('Whey Protein')], 'wh whe')).toEqual([
        'Whey Protein',
      ]);
    });

    it('treats punctuation in the query as a separator', () => {
      expect(found([makeEntry('Whey Protein')], 'whey-prot')).toEqual([
        'Whey Protein',
      ]);
      expect(found([makeEntry('Whey Protein')], '(whey)')).toEqual([
        'Whey Protein',
      ]);
    });

    it('finds a product by a word of its title with punctuation around it', () => {
      expect(found([makeEntry('(Kids) [Pack] a&b')], 'kids')).toEqual([
        '(Kids) [Pack] a&b',
      ]);
      expect(found([makeEntry('(Kids) [Pack] a&b')], 'pack b')).toEqual([
        '(Kids) [Pack] a&b',
      ]);
    });

    it('finds nothing for an unknown token, even when another token matches', () => {
      expect(found([makeEntry('Whey Protein')], 'zzz')).toEqual([]);
      expect(found([makeEntry('Whey Protein')], 'whey zzz')).toEqual([]);
    });

    it('finds nothing in an empty index', () => {
      expect(searchEntries([], 'whey')).toEqual([]);
    });

    it('gives the entries themselves', () => {
      const entry = makeEntry('Whey');
      expect(searchEntries(prepareSearch([entry]), 'whey')[0]).toBe(entry);
    });
  });

  describe('the limit argument', () => {
    const many = () =>
      prepareSearch(
        Array.from({ length: 9 }, (_, i) => makeEntry(`Whey ${i + 1}`)),
      );

    it('lists SEARCH_MAX_RESULTS entries by default', () => {
      expect(searchEntries(many(), 'whey')).toHaveLength(6);
    });

    it('lists as many entries as the limit says, in catalog order', () => {
      const index = many();
      expect(searchEntries(index, 'whey', 9).map((e) => e.title)).toEqual([
        'Whey 1',
        'Whey 2',
        'Whey 3',
        'Whey 4',
        'Whey 5',
        'Whey 6',
        'Whey 7',
        'Whey 8',
        'Whey 9',
      ]);
      expect(searchEntries(index, 'whey', 2)).toHaveLength(2);
    });
  });

  describe('the fields', () => {
    it('finds a product by its title', () => {
      expect(found([makeEntry('Whey')], 'whe')).toEqual(['Whey']);
    });

    it('finds a product by its brand', () => {
      expect(
        found([makeEntry('Gold', { brand: 'Herbalmax' })], 'herbal'),
      ).toEqual(['Gold']);
    });

    it('finds a product by any one of its several categories', () => {
      const entries = [
        makeEntry('Gold', {
          categories: ['Proteínas', 'Suplementos y Vitaminas', 'Ofertas'],
        }),
      ];
      expect(found(entries, 'proteinas')).toEqual(['Gold']);
      expect(found(entries, 'suplementos')).toEqual(['Gold']);
      expect(found(entries, 'ofertas')).toEqual(['Gold']);
      expect(found(entries, 'vitaminas')).toEqual(['Gold']);
    });

    it('finds a product when its categories hold the tokens together', () => {
      const entries = [
        makeEntry('Gold', { categories: ['Proteínas', 'Ofertas'] }),
      ];
      expect(found(entries, 'ofertas proteinas')).toEqual(['Gold']);
    });

    it('finds a product by a tag', () => {
      expect(
        found([makeEntry('Gold', { tags: ['vegano', 'sin azúcar'] })], 'azuc'),
      ).toEqual(['Gold']);
    });

    it('finds a product when the tokens come from different fields', () => {
      const entry = makeEntry('Whey', {
        brand: 'Herbalmax',
        categories: ['Proteínas'],
        tags: ['vegano'],
      });
      expect(found([entry], 'whey herbal')).toEqual(['Whey']);
      expect(found([entry], 'whey proteinas')).toEqual(['Whey']);
      expect(found([entry], 'whey vegano')).toEqual(['Whey']);
      expect(found([entry], 'herbal proteinas vegano whey')).toEqual(['Whey']);
    });

    it('does not read anything else of the entry', () => {
      const entry = makeEntry('Whey', {
        handle: 'secret-handle',
        url: '/producto/secret-url/',
        price: '$99.00',
        image: '/img/secret-image.webp',
      });
      expect(found([entry], 'secret')).toEqual([]);
      expect(found([entry], 'producto')).toEqual([]);
      expect(found([entry], '99')).toEqual([]);
      expect(found([entry], 'img')).toEqual([]);
    });
  });

  describe('the order', () => {
    it('puts a title that starts with the whole query before a title that has the word later', () => {
      const entries = [
        makeEntry('Isolate Whey Protein'),
        makeEntry('Whey Isolate'),
      ];
      expect(found(entries, 'whey')).toEqual([
        'Whey Isolate',
        'Isolate Whey Protein',
      ]);
    });

    it('takes the whole query as one piece for the first tier: the same words in another order are the second tier', () => {
      const entries = [
        makeEntry('Whey Protein'),
        makeEntry('Protein Whey Gold'),
      ];
      expect(found(entries, 'protein whey')).toEqual([
        'Protein Whey Gold',
        'Whey Protein',
      ]);
    });

    it('puts a title that has every token before a brand match', () => {
      const entries = [
        makeEntry('Creatina', { brand: 'Gold Nutrition' }),
        makeEntry('Pre Gold'),
      ];
      expect(found(entries, 'gold')).toEqual(['Pre Gold', 'Creatina']);
    });

    it('puts a brand match before a category match', () => {
      const entries = [
        makeEntry('Gomitas', { categories: ['Vitaminas'] }),
        makeEntry('Creatina', { brand: 'Vitaminas Co' }),
      ];
      expect(found(entries, 'vitaminas')).toEqual(['Creatina', 'Gomitas']);
    });

    it('puts a category match before a tag match', () => {
      const entries = [
        makeEntry('Gomitas', { tags: ['vitaminas'] }),
        makeEntry('Creatina', { categories: ['Vitaminas'] }),
      ];
      expect(found(entries, 'vitaminas')).toEqual(['Creatina', 'Gomitas']);
    });

    it('puts the five tiers in order whatever the catalog order', () => {
      const entries = [
        makeEntry('Tag one', { tags: ['cacao'] }),
        makeEntry('Category one', { categories: ['Cacao'] }),
        makeEntry('Brand one', { brand: 'Cacao' }),
        makeEntry('Pure Cacao'),
        makeEntry('Cacao Pure'),
      ];
      expect(found(entries, 'cacao')).toEqual([
        'Cacao Pure',
        'Pure Cacao',
        'Brand one',
        'Category one',
        'Tag one',
      ]);
    });

    it('ranks a query whose tokens come from several fields by the weakest field it needs', () => {
      const entries = [
        makeEntry('Whey C', { tags: ['herbalmax'] }),
        makeEntry('Whey B', { categories: ['Herbalmax'] }),
        makeEntry('Whey A', { brand: 'Herbalmax' }),
        makeEntry('Herbalmax whey pure'),
      ];
      expect(found(entries, 'whey herbalmax')).toEqual([
        'Herbalmax whey pure',
        'Whey A',
        'Whey B',
        'Whey C',
      ]);
    });

    it('keeps the catalog order inside a tier', () => {
      const entries = [
        makeEntry('Pure Cacao 3'),
        makeEntry('Pure Cacao 1'),
        makeEntry('Pure Cacao 2'),
      ];
      expect(found(entries, 'cacao')).toEqual([
        'Pure Cacao 3',
        'Pure Cacao 1',
        'Pure Cacao 2',
      ]);
    });

    it.each([
      ['title start', (title: string) => makeEntry(`Cacao ${title}`)],
      ['title word', (title: string) => makeEntry(`${title} cacao`)],
      ['brand', (title: string) => makeEntry(title, { brand: 'Cacao' })],
      [
        'category',
        (title: string) => makeEntry(title, { categories: ['Cacao'] }),
      ],
      ['tag', (title: string) => makeEntry(title, { tags: ['cacao'] })],
    ])('keeps the catalog order inside the tier of a %s', (_tier, make) => {
      expect(
        found([make('Z'), make('A'), make('M')], 'cacao').map((title) =>
          title.replace(/cacao/i, '').trim(),
        ),
      ).toEqual(['Z', 'A', 'M']);
    });
  });

  describe('the limit', () => {
    const many = (count: number): SearchEntry[] =>
      Array.from({ length: count }, (_, i) => makeEntry(`Cacao ${i + 1}`));

    it.each([
      [0, 0],
      [1, 1],
      [5, 5],
      [6, 6],
      [7, 6],
      [20, 6],
    ])('lists %s matches as %s', (matches, listed) => {
      expect(found(many(matches), 'cacao')).toHaveLength(listed);
    });

    it('lists the first six in catalog order', () => {
      expect(found(many(8), 'cacao')).toEqual([
        'Cacao 1',
        'Cacao 2',
        'Cacao 3',
        'Cacao 4',
        'Cacao 5',
        'Cacao 6',
      ]);
    });

    it('cuts after the ranking: a better match late in the catalog takes a place', () => {
      const entries = [
        ...Array.from({ length: 6 }, (_, i) =>
          makeEntry(`Tag ${i + 1}`, { tags: ['cacao'] }),
        ),
        makeEntry('Cacao Best'),
      ];
      expect(found(entries, 'cacao')).toEqual([
        'Cacao Best',
        'Tag 1',
        'Tag 2',
        'Tag 3',
        'Tag 4',
        'Tag 5',
      ]);
    });
  });

  describe('the queries that find nothing', () => {
    const entries = [
      makeEntry('Whey Protein', { brand: 'A B', categories: ['A'] }),
      makeEntry('A'),
    ];

    it.each([
      [''],
      ['w'],
      ['W'],
      [' w '],
      ['w!'],
      ['á'],
      ['   '],
      ['!!!'],
      ['()'],
      ['  .  '],
    ])('finds nothing for the query %j', (query) => {
      expect(found(entries, query)).toEqual([]);
    });

    it('finds products from 2 characters', () => {
      expect(found(entries, 'wh')).toEqual(['Whey Protein']);
      expect(found(entries, ' wh ')).toEqual(['Whey Protein']);
    });

    it('searches two one-character tokens, since the query has 3 characters', () => {
      expect(found(entries, 'a b')).toEqual(['Whey Protein']);
    });
  });

  describe('hostile input', () => {
    it.each([
      ['<script>alert(1)</script>'],
      ['&amp;'],
      ['('],
      ['(('],
      ['['],
      ['[a-'],
      ['\\'],
      ['\\p{L}'],
      ['.*'],
      ['(?'],
      ['a|b'],
      ['$^'],
      ['+'],
      ['?'],
      ['__proto__'],
      ['constructor'],
      ['toString'],
      ['\u0000\u0001'],
      ['\u{1F600}\u{1F600}'],
      ['x'.repeat(10_000)],
    ])('finds nothing and does not throw for %j', (query) => {
      const entries = [
        makeEntry('Whey Protein', {
          brand: 'Herbalmax',
          categories: ['Proteínas'],
          tags: ['x'],
        }),
      ];
      expect(found(entries, query)).toEqual([]);
    });

    it('treats metacharacters in a title as plain text', () => {
      const entries = [makeEntry('Whey (Kids) [Pack] .* \\ + ?')];
      expect(found(entries, 'kids')).toEqual(['Whey (Kids) [Pack] .* \\ + ?']);
      expect(found(entries, '.*')).toEqual([]);
      expect(found(entries, 'kids pack')).toEqual([
        'Whey (Kids) [Pack] .* \\ + ?',
      ]);
    });

    it('does not find a product by a name that every object has', () => {
      expect(found([makeEntry('Whey')], 'constructor')).toEqual([]);
      expect(found([makeEntry('Constructor kit')], 'construct')).toEqual([
        'Constructor kit',
      ]);
    });
  });
});

describe('searchFromQuery', () => {
  it.each([
    ['?q=whey', 'whey'],
    ['q=whey', 'whey'],
    ['?orden=price-asc&q=whey', 'whey'],
    ['?q=prote%C3%ADna+whey', 'proteína whey'],
    ['?q=a%26b', 'a&b'],
    ['?q=a&q=b', 'a'],
    ['?q=', ''],
    ['?q', ''],
    ['?orden=price-asc', ''],
    ['?Q=whey', ''],
    ['?query=whey', ''],
    ['', ''],
  ])('reads %j as %j', (search, expected) => {
    expect(searchFromQuery(search)).toBe(expected);
  });
});

describe('withSearchQuery', () => {
  const href = 'https://tienda.example/tienda/';

  it('sets the q parameter', () => {
    expect(withSearchQuery(href, 'whey').href).toBe(
      'https://tienda.example/tienda/?q=whey',
    );
  });

  it('replaces the text of a q that is already there', () => {
    expect(withSearchQuery(`${href}?q=old`, 'new').href).toBe(
      'https://tienda.example/tienda/?q=new',
    );
  });

  it('keeps the other parameters and the fragment', () => {
    expect(withSearchQuery(`${href}?orden=price-asc#top`, 'whey').href).toBe(
      'https://tienda.example/tienda/?orden=price-asc&q=whey#top',
    );
  });

  it('encodes the text', () => {
    expect(withSearchQuery(href, 'a&b=c d').searchParams.get('q')).toBe(
      'a&b=c d',
    );
    expect(withSearchQuery(href, 'a&b=c').search).toBe('?q=a%26b%3Dc');
  });

  it('keeps the text as typed, spaces included', () => {
    expect(withSearchQuery(href, ' whey ').searchParams.get('q')).toBe(
      ' whey ',
    );
  });

  it.each([[''], ['   '], ['\t']])(
    'removes the q parameter for the text %j and keeps the others',
    (query) => {
      expect(
        withSearchQuery(`${href}?orden=price-desc&q=whey`, query).href,
      ).toBe('https://tienda.example/tienda/?orden=price-desc');
      expect(withSearchQuery(`${href}?q=whey`, query).href).toBe(href);
    },
  );

  it('does not change the address it was given', () => {
    const source = `${href}?q=old`;
    withSearchQuery(source, 'new');
    expect(source).toBe(`${href}?q=old`);
  });

  it('round-trips with searchFromQuery', () => {
    const url = withSearchQuery(href, 'Proteína & más');
    expect(searchFromQuery(url.search)).toBe('Proteína & más');
  });
});
