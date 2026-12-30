// The Contacto page's map and the links out of it. "Cómo llegar" must ask Google Maps for the route to the store's
// coordinates, and the map pins the same point. The WhatsApp card is pressed once, and nothing is sent: the fixtures
// abort every request to WhatsApp and record its address.
import {
  contactsSection,
  fill,
  storeLocation,
  storeMapEmbedFallback,
  storeValues,
  whatsapp,
} from './support/content';
import { expect, test } from './support/fixtures';

test('"Cómo llegar" links to the route to the store coordinates', async ({
  page,
}) => {
  await page.goto('/contacto/');
  const location = storeLocation();
  const link = page
    .getByRole('main')
    .getByRole('link', { name: contactsSection('map').directions });
  const href = await link.getAttribute('href');
  expect(href).not.toBeNull();
  const url = new URL(String(href));
  expect(url.searchParams.get('api')).toBe('1');
  if (location) {
    expect(`${url.origin}${url.pathname}`).toBe(
      'https://www.google.com/maps/dir/',
    );
    expect(url.searchParams.get('destination')).toBe(
      `${location.lat},${location.lng}`,
    );
  } else {
    // Without coordinates the link searches the street address.
    expect(`${url.origin}${url.pathname}`).toBe(
      'https://www.google.com/maps/search/',
    );
    expect(url.searchParams.get('query')).toBeTruthy();
  }
});

test('the map frame pins the store coordinates, with no key', async ({
  page,
}) => {
  await page.goto('/contacto/');
  const location = storeLocation();
  await expect(page.getByTitle(contactsSection('map').title)).toHaveAttribute(
    'src',
    location
      ? `https://www.google.com/maps?q=${location.lat},${location.lng}&output=embed`
      : storeMapEmbedFallback(),
  );
});

test('the WhatsApp card opens the greeting, and the chat is never sent', async ({
  page,
  traffic,
}) => {
  await page.goto('/contacto/');
  const copy = contactsSection('contact');
  const card = page
    .getByRole('main')
    .getByRole('link', { name: copy.cards.whatsapp.label });
  const href = await card.getAttribute('href');
  expect(href).not.toBeNull();
  const url = new URL(String(href));
  expect(`${url.origin}${url.pathname}`).toBe(
    `https://wa.me/${whatsapp().phone}`,
  );
  expect(url.searchParams.get('text')).toBe(
    fill(copy.cards.whatsapp.prefill, { store: storeValues().name }),
  );

  await card.click();
  await expect.poll(() => traffic.whatsapp).toHaveLength(1);
  const sent = new URL(traffic.whatsapp[0] ?? '');
  expect(sent.host).toBe('wa.me');
  expect(sent.searchParams.get('text')).toBe(url.searchParams.get('text'));
});
