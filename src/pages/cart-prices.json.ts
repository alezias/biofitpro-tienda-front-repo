// Today's price, stock and names of every variant, from the same catalog as the pages. The cart reads it
// when it opens, to bring its saved lines up to date.
import type { APIRoute } from 'astro';
import { buildPriceList } from '../lib/cart-refresh';
import { commerce } from '../lib/commerce';

export const GET: APIRoute = async () =>
  new Response(JSON.stringify(buildPriceList(await commerce.listProducts())), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
