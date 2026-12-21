// The web app manifest is an endpoint, not a static file, so the name and the city follow the settings.
import type { APIRoute } from 'astro';
import { webManifest } from '../lib/seo/manifest';
import { getSettings, getStore } from '../lib/settings';

export const GET: APIRoute = async () =>
  new Response(
    JSON.stringify(
      webManifest(await getSettings('site'), await getStore()),
      null,
      2,
    ),
    { headers: { 'Content-Type': 'application/manifest+json; charset=utf-8' } },
  );
