import { describe, expect, it } from 'vitest';
import { linkWidthOf, menuTooLongError } from './menu-width';

const TEN_LETTERS = 'Suplemento';

describe('linkWidthOf', () => {
  it("starts today's five-link menu from the nav breakpoint", () => {
    expect(
      linkWidthOf(['Inicio', 'Tienda', 'Combos', 'Nosotros', 'Contacto']),
    ).toBe(821);
  });

  it('starts an empty menu from the nav breakpoint', () => {
    expect(linkWidthOf([])).toBe(821);
  });

  it('moves to the next width when the menu is too wide for the nav breakpoint', () => {
    expect(
      linkWidthOf([TEN_LETTERS, TEN_LETTERS, TEN_LETTERS, TEN_LETTERS]),
    ).toBe(1024);
  });

  it('moves to the widest width for a long menu', () => {
    expect(linkWidthOf(Array(6).fill(TEN_LETTERS))).toBe(1200);
  });

  it('gives no width when the menu fits none', () => {
    expect(linkWidthOf(Array(7).fill(TEN_LETTERS))).toBeUndefined();
  });

  it('moves an all-caps menu off the nav breakpoint, since capitals are wider', () => {
    expect(
      linkWidthOf(['INICIO', 'TIENDA', 'COMBOS', 'NOSOTROS', 'CONTACTO']),
    ).toBe(1024);
  });

  it('counts the letters of a label, so longer labels need a wider bar', () => {
    const short = linkWidthOf(['Tienda', 'Combos', 'Inicio', 'Ofertas']);
    const long = linkWidthOf([
      'Colágeno hidrolizado',
      'Medios de pago',
      'Preguntas frecuentes',
      'Ashwagandha',
    ]);
    expect(short).toBe(821);
    expect(long).toBe(1200);
  });
});

/** Labels of the given letter counts; each is made of "o", a lowercase letter the width check counts as one letter. */
const lettersOf = (counts: number[]): string[] =>
  counts.map((n) => 'o'.repeat(n));

describe('linkWidthOf at eight links', () => {
  it('fits eight names of sixty-one letters on the widest bar', () => {
    expect(linkWidthOf(lettersOf([8, 8, 8, 8, 8, 8, 8, 5]))).toBe(1200);
  });

  it('gives no width for eight names of sixty-two letters', () => {
    expect(linkWidthOf(lettersOf([8, 8, 8, 8, 8, 8, 7, 7]))).toBeUndefined();
  });
});

describe('menuTooLongError', () => {
  it('says the menu is too long in Spanish and then in English', () => {
    expect(menuTooLongError()).toBe(
      [
        'El menú principal es demasiado largo para la cabecera: acorta un texto o quita un elemento.',
        'The main menu is too long for the header: shorten a text or remove an item.',
      ].join('\n'),
    );
  });
});
