/** The `product-card` settings group: src/content/settings/product-card.yaml. */
import { z } from 'astro/zod';
import { TEXT_DEFAULTS } from '../../content-defaults';
import { DEFAULT_LANGUAGE, type Language } from '../../content-text';
import { STORE_TOKENS, tokenHelp } from '../../content-tokens';
import { fieldKit } from '../shared';

export const productCardSchema = (language: Language = DEFAULT_LANGUAGE) => {
  const { t, kind, string, text, plural } = fieldKit(language);
  return z.object({
    kind: kind('product-card'),
    addLabel: text({
      es: [
        'Texto de agregar',
        'Texto visible del botón de agregar rápido de una tarjeta, antes del ícono de más. Ej.: "Agregar". Una tarjeta agotada muestra en su lugar el texto de la insignia de agotado.',
      ],
      en: 'Visible text of the quick-add button on a card, before the plus icon, e.g. "Agregar". A sold-out card shows the sold-out badge text instead.',
    }),
    chooseFlavorLabel: text({
      es: [
        'Texto de elegir sabor',
        'Texto visible del botón de un producto con sabores, antes del ícono de flecha, en una tarjeta ancha. Ej.: "Elegir sabor".',
      ],
      en: 'Visible text of the button of a product with flavors, before the arrow icon, on a wide card, e.g. "Elegir sabor".',
    }),
    chooseOptionLabel: text({
      es: [
        'Texto de elegir opción',
        'Texto visible del botón de un producto con opciones (cuando sus variantes no son sabores), antes del ícono de flecha, en una tarjeta ancha. Ej.: "Elegir opción".',
      ],
      en: 'Visible text of the button of a product with options (when its variants are not flavors), before the arrow icon, on a wide card, e.g. "Elegir opción".',
    }),
    chooseShortLabel: text({
      es: [
        'Texto de elegir corto',
        'Texto visible del botón de un producto con sabores u opciones en una tarjeta angosta (dos columnas en el celular), antes del ícono de flecha. Ej.: "Elegir".',
      ],
      en: 'Visible text of the button of a product with choices on a narrow card (two columns on a phone), before the arrow icon, e.g. "Elegir".',
    }),
    ariaAdd: text(
      {
        es: [
          'Accesible: agregar',
          'Nombre del botón de agregar para lectores de pantalla. Conserva {title}: el sitio lo reemplaza por el nombre del producto.',
        ],
        en: 'Screen-reader name of the add button. Placeholder: {title}.',
      },
      ['title'],
      TEXT_DEFAULTS.settings['product-card'].ariaAdd,
    ),
    ariaChoose: text(
      {
        es: [
          'Accesible: elegir opciones',
          'Nombre del enlace a un producto con opciones (abre la página del producto) para lectores de pantalla. Conserva {title}: el sitio lo reemplaza por el nombre del producto.',
        ],
        en: 'Screen-reader name of the link to a product with choices (it opens the product page). Placeholder: {title}.',
      },
      ['title'],
      TEXT_DEFAULTS.settings['product-card'].ariaChoose,
    ),
    ariaSoldOut: text(
      {
        es: [
          'Accesible: agotado',
          'Nombre de un producto agotado para lectores de pantalla. Conserva {title}: el sitio lo reemplaza por el nombre del producto.',
        ],
        en: 'Screen-reader name of a sold-out product. Placeholder: {title}.',
      },
      ['title'],
      TEXT_DEFAULTS.settings['product-card'].ariaSoldOut,
    ),
    fromLabel: text({
      es: [
        'Precio desde',
        'Palabra antes del precio cuando las opciones cuestan más que el precio más bajo. Ej.: "Desde".',
      ],
      en: 'Word before the price when the options cost more than the lowest price, e.g. "Desde".',
    }),
    brandFallback: t(
      string(STORE_TOKENS).default('{store}'),
      tokenHelp(
        {
          es: [
            'Marca de respaldo',
            'Texto de la línea de marca de una tarjeta cuyo producto no tiene marca, por ejemplo un combo. Conserva {store}: el sitio lo reemplaza por el nombre de la tienda. Vacío: la línea queda vacía.',
          ],
          en: 'Brand line of a card whose product has no brand, e.g. a combo. Placeholder: {store}, the store name. Empty: the line stays empty.',
        },
        STORE_TOKENS,
      ),
    ),
    badges: t(
      z.object({
        combo: text({
          es: ['Insignia: combo', 'Insignia de un combo.'],
          en: 'Badge of a combo.',
        }),
        oferta: text({
          es: ['Insignia: oferta', 'Insignia de un producto en oferta.'],
          en: 'Badge of a product on offer.',
        }),
        envio: text({
          es: [
            'Insignia: envío gratis',
            'Insignia de un producto con envío gratis.',
          ],
          en: 'Badge of a product with free shipping.',
        }),
        agotado: text({
          es: ['Insignia: agotado', 'Insignia de un producto agotado.'],
          en: 'Badge of a sold-out product.',
        }),
      }),
      {
        es: [
          'Insignias',
          'Textos de las insignias sobre la foto del producto.',
        ],
        en: 'Labels of the badges on the product photo.',
      },
    ),
    counts: t(
      z.object({
        flavor: plural({
          es: ['Conteo de sabores', 'Cantidad de sabores. Ej.: "{n} sabores".'],
          en: 'Number of flavors, e.g. "{n} sabores".',
        }),
        option: plural({
          es: [
            'Conteo de opciones',
            'Cantidad de opciones. Ej.: "{n} opciones".',
          ],
          en: 'Number of options, e.g. "{n} opciones".',
        }),
        product: plural({
          es: [
            'Conteo de productos',
            'Cantidad de productos de un cuadro de categoría. Ej.: "{n} productos".',
          ],
          en: 'Number of products on a category tile, e.g. "{n} productos".',
        }),
        more: text(
          {
            es: [
              'Combo: productos de más',
              'Texto que sigue a los primeros productos de un combo en su tarjeta, con cuántos quedan fuera. Conserva {n}: el sitio lo reemplaza por el número. Ej.: "+{n}".',
            ],
            en: 'Text after the first products of a combo on its card, with how many are left out. {n} becomes the number, e.g. "+{n}".',
          },
          ['n'],
        ),
      }),
      {
        es: [
          'Conteos',
          'Conteos de la línea bajo el nombre de un producto y de los cuadros de categoría. Conserva {n}: el sitio lo reemplaza por el número.',
        ],
        en: 'Counts in the line under a product name and on the category tiles. {n} becomes the number.',
      },
    ),
  });
};
