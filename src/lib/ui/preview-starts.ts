/**
 * For the CMS preview only (PreviewScripts.astro). The preview patches a page in place without
 * loading or running scripts, so a part the patch adds may find its script missing. These are
 * started on load and again after each patch; each start is safe to repeat. The reveal of the edited
 * field's panel (preview-reveal.ts) is started once, on load, since its listeners last for the page.
 */
import { startTikTok } from '../home/tiktok';
import { initBrands } from './brands';
import { initFaqLinks } from './faq-links';
import { initPhotoRow } from './photo-row';
import { initPhotoZoom } from './photo-zoom';
import { startPreviewReveal } from './preview-reveal';

export function startPreviewScripts(doc: Document = document): void {
  const start = (): void => {
    for (const root of doc.querySelectorAll<HTMLElement>(
      '[data-photo-gallery]',
    ))
      initPhotoRow(root);
    for (const root of doc.querySelectorAll<HTMLElement>('[data-photo-zoom]'))
      initPhotoZoom(root, doc);
    initBrands(doc);
    initFaqLinks(doc);
    startTikTok(doc);
  };
  start();
  doc.addEventListener('cms:updated', start);
  startPreviewReveal(doc);
}
