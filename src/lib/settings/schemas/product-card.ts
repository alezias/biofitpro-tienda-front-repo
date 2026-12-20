/** The `product-card` settings group: src/content/settings/product-card.yaml. */
import { z } from 'astro/zod';
import { DEFAULT_LANGUAGE, type Language } from '../../content-text';
import { fieldKit } from '../shared';

export const productCardSchema = (language: Language = DEFAULT_LANGUAGE) => {
  const { t, kind, text, plural } = fieldKit(language);
  return z.object({
    kind: kind('product-card'),
    addLabel: text({
      es: [
        'Texto de agregar',
        'Texto visible del botón de agregar rápido de una tarjeta, antes del ícono de más. Ej.: "Agregar". Una tarjeta agotada muestra en su lugar el texto de la insignia de agotado.',
      ],
      en: 'Visible text of the quick-add button on a card, before the plus icon, e.g. "Agregar". A sold-out card shows the sold-out badge text instead.',
    }),
    chooseLabel: text({
      es: [
        'Texto de elegir',
        'Texto visible del enlace a un producto con opciones, antes del ícono de flecha. Ej.: "Ver".',
      ],
      en: 'Visible text of the link to a product with choices, before the arrow icon, e.g. "Ver".',
    }),
    ariaAdd: text({
      es: [
        'Accesible: agregar',
        'Nombre del botón de agregar para lectores de pantalla. Conserva {title}: el sitio lo reemplaza por el nombre del producto.',
      ],
      en: 'Screen-reader name of the add button. Placeholder: {title}.',
    }),
    ariaChoose: text({
      es: [
        'Accesible: elegir opciones',
        'Nombre del enlace a un producto con opciones (abre la página del producto) para lectores de pantalla. Conserva {title}: el sitio lo reemplaza por el nombre del producto.',
      ],
      en: 'Screen-reader name of the link to a product with choices (it opens the product page). Placeholder: {title}.',
    }),
    ariaSoldOut: text({
      es: [
        'Accesible: agotado',
        'Nombre de un producto agotado para lectores de pantalla. Conserva {title}: el sitio lo reemplaza por el nombre del producto.',
      ],
      en: 'Screen-reader name of a sold-out product. Placeholder: {title}.',
    }),
    fromLabel: text({
      es: [
        'Precio desde',
        'Palabra antes del precio cuando las opciones cuestan más que el precio más bajo. Ej.: "Desde".',
      ],
      en: 'Word before the price when the options cost more than the lowest price, e.g. "Desde".',
    }),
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
            'Cantidad de productos: el contenido de un combo y el conteo de un cuadro de categoría. Ej.: "{n} productos".',
          ],
          en: 'Number of products: the contents of a combo, and the count on a category tile, e.g. "{n} productos".',
        }),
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
