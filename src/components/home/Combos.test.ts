import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it, vi } from 'vitest';
import type { Product } from '../../lib/commerce';
import Combos from './Combos.astro';

const CARD = {
  kind: 'product-card',
  addLabel: 'Agregar',
  chooseFlavorLabel: 'Elegir sabor',
  chooseOptionLabel: 'Elegir opción',
  chooseShortLabel: 'Elegir',
  ariaAdd: 'Agregar {title} al carrito',
  ariaChoose: 'Elegir opciones de {title}',
  ariaSoldOut: '{title}: agotado',
  fromLabel: 'Desde',
  badges: {
    combo: 'Combo',
    oferta: 'Oferta',
    envio: 'Envío gratis',
    agotado: 'Agotado',
  },
  counts: {
    flavor: { one: '{n} sabor', many: '{n} sabores' },
    option: { one: '{n} opción', many: '{n} opciones' },
    product: { one: '{n} producto', many: '{n} productos' },
    more: '+{n}',
  },
};

vi.mock('../../lib/settings', () => ({
  getSettings: async () => CARD,
}));

const COPY = {
  anchor: 'combos',
  eyebrow: 'Combos',
  title: 'Arma tu combo',
  lead: 'Texto',
  link: { label: 'Ver todos', href: '/tienda/combos' },
};

const money = (amount: number) => ({ amount, currency: 'USD' });

function makeCombo(over: Partial<Product> = {}): Product {
  return {
    id: 'combo-uno',
    handle: 'combo-uno',
    title: 'Combo Uno',
    sku: 'BF-001',
    description: '',
    images: [],
    price: money(45),
    variants: [
      {
        id: 'bfp-pes-009',
        sku: 'BF-001',
        title: 'Default Title',
        price: money(45),
        available: true,
      },
    ],
    tags: [],
    collectionHandles: [],
    isCombo: true,
    includes: [],
    ...over,
  };
}

async function render(products: Product[]): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(Combos, { props: { copy: COPY, products } });
}

/** The first `<button>` that matches, as one opening tag and its content. */
function button(html: string, labelled: RegExp): string {
  const found = [...html.matchAll(/<button\b[^>]*>[\s\S]*?<\/button>/g)].find(
    (m) => labelled.test(m[0]),
  );
  if (!found) throw new Error(`no button matches ${labelled}`);
  return found[0];
}

describe('Combos', () => {
  it('adds each combo to the cart with the "Agregar" button, as the other cards do', async () => {
    const html = await render([makeCombo()]);
    const add = button(html, /data-quick-add/);
    expect(add).toContain('aria-label="Agregar Combo Uno al carrito"');
    expect(add).toMatch(/>\s*Agregar\s*<svg/);
    expect(add).not.toMatch(/\sdisabled[\s>=]/);
    expect(add).toContain('&quot;variantId&quot;:&quot;bfp-pes-009&quot;');
    expect(add).toContain('&quot;productHandle&quot;:&quot;combo-uno&quot;');
    expect(add).toContain('&quot;quantity&quot;:1');
  });

  it('does not send the combo to WhatsApp from the card, nor use the old "Pedir" text', async () => {
    const html = await render([makeCombo()]);
    expect(html).not.toContain('wa.me');
    expect(html).not.toContain('Pedir');
  });

  it('keeps the title linked to the combo page', async () => {
    const html = await render([makeCombo()]);
    expect(html).toContain('href="/producto/combo-uno/"');
  });

  it('names the first three items under the title and counts the rest', async () => {
    const html = await render([
      makeCombo({ includes: ['Chupapanza', 'Seven-Lax', 'Bloom', 'Fibra'] }),
    ]);
    expect(html).toContain(
      '<p class="text-[14px] font-medium leading-5 text-ink-muted">Chupapanza · Seven-Lax · Bloom +1</p>',
    );
    expect(html.indexOf('Combo Uno')).toBeLessThan(html.indexOf('Chupapanza'));
    expect(html).not.toContain('Fibra');
  });

  it('shows no contents line for a combo that lists none', async () => {
    const html = await render([makeCombo({ includes: [] })]);
    expect(html).not.toContain(' · ');
    expect(html).not.toContain('font-medium leading-5 text-ink-muted">');
  });

  it('shows a sold-out combo as a disabled pill with the sold-out text and no cart line', async () => {
    const html = await render([
      makeCombo({
        variants: [
          {
            id: 'bfp-pes-009',
            sku: 'BF-001',
            title: 'Default Title',
            price: money(45),
            available: false,
          },
        ],
      }),
    ]);
    const pill = button(html, /data-quick-add/);
    expect(pill).toMatch(/\sdisabled[\s>=]/);
    expect(pill).toContain('aria-label="Combo Uno: agotado"');
    expect(pill).toMatch(/>\s*Agotado\s*<\/button>/);
    expect(pill).not.toContain('Agregar');
  });
});
