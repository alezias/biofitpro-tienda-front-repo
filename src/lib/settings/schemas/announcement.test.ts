import { describe, expect, it } from 'vitest';
import { undescribedFields } from '../../pages/shared';
import type { Settings } from '../schema';
import { announcementSchema } from './announcement';

const makeAnnouncement = (): Settings<'announcement'> => ({
  kind: 'announcement',
  text: 'Envío *GRATIS* en compras desde {threshold} · Entrega el mismo día en Quito',
  phoneText: 'Envío *GRATIS* desde {threshold} · Mismo día en Quito',
  show: true,
});

describe('announcementSchema', () => {
  it('parses a complete file without changing it', () => {
    expect(announcementSchema().parse(makeAnnouncement())).toEqual(
      makeAnnouncement(),
    );
  });

  it('refuses a file that lacks any one of its keys, except the phone text and the show switch', () => {
    const data = makeAnnouncement();
    const accepted = Object.keys(data).filter((key) => {
      const file: Record<string, unknown> = { ...data };
      delete file[key];
      return announcementSchema().safeParse(file).success;
    });
    expect(accepted).toEqual(['phoneText', 'show']);
  });

  it.each([
    ['on', true],
    ['off', false],
  ])('keeps the bar %s when show is %s', (_, show) => {
    expect(
      announcementSchema().parse({ ...makeAnnouncement(), show }).show,
    ).toBe(show);
  });

  it('shows the bar when show is missing', () => {
    const { show: _show, ...file } = makeAnnouncement();
    expect(announcementSchema().parse(file)).toEqual(makeAnnouncement());
  });

  it('refuses a show value that is not a boolean', () => {
    expect(
      announcementSchema().safeParse({ ...makeAnnouncement(), show: 'false' })
        .success,
    ).toBe(false);
  });

  it.each([
    ['missing', undefined],
    ['empty', ''],
  ])('accepts an announcement whose phone text is %s', (_, phoneText) => {
    expect(
      announcementSchema().safeParse({ ...makeAnnouncement(), phoneText })
        .success,
    ).toBe(true);
  });

  it('refuses an empty text', () => {
    expect(
      announcementSchema().safeParse({ ...makeAnnouncement(), text: '' })
        .success,
    ).toBe(false);
  });

  it('describes every field', () => {
    expect(undescribedFields(announcementSchema())).toEqual([]);
    expect(undescribedFields(announcementSchema('en'), false)).toEqual([]);
  });

  it('labels a field in the language it is built for', () => {
    expect(announcementSchema().shape.text.meta()).toEqual({
      title: 'Anuncio',
      description:
        'Texto de la barra sobre el encabezado. *palabra* se pinta con el color de acento. Conserva {threshold}: el sitio lo reemplaza por el mínimo de envío gratis. El monto de {threshold} se cambia en "Envío gratis desde", en los ajustes de la tienda.',
    });
    expect(announcementSchema('en').shape.text.meta()).toEqual({
      description:
        'Text of the bar above the header. *word* is drawn in the accent color. Placeholder: {threshold}. The {threshold} amount is edited in "Free shipping threshold", in the store settings.',
    });
  });

  it('labels and explains the show switch in both languages', () => {
    expect(announcementSchema().shape.show.meta()).toEqual({
      title: 'Mostrar barra',
      description:
        'Muestra la barra sobre el encabezado. Encendida por defecto: si falta en el archivo, se muestra. Apagada: no se dibuja la barra y la página empieza en el encabezado.',
    });
    expect(announcementSchema('en').shape.show.meta()).toEqual({
      description:
        'Shows the bar above the header. On by default: a missing value also shows it. Off: no bar is drawn and the page starts at the header.',
    });
  });
});
