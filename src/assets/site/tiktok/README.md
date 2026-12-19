# TikTok widget screenshots

Pictures of the TikTok creator embed, shown in the Inicio "Síguenos" card while the live embed loads (it takes 1 to 3 seconds). When the live embed is ready, the picture fades out. If TikTok is blocked or slow, the picture stays as a link to the profile.

| File | What it is | Used when the TikTok card is |
| --- | --- | --- |
| `widget-mobile.png` | The embed in its narrow layout | under about 520 px wide: phones, and the two-column page from 768 to 1199 px |
| `widget-desktop.png` | The embed in its wide layout | 520 px wide or more: the one-column page from 600 to 767 px, and the two-column page from 1200 px |

In viewport terms: mobile below 600 px and from 768 to 1199 px, desktop from 600 to 767 px and from 1200 px. The ranges live in `src/lib/home/tiktok.ts`.

## Swap a screenshot

Replace the file and keep its name. No code or content change is needed; Astro turns the PNG into webp at build. The alt text is in `src/content/pages/home.yaml` (`social.tiktok.snapshots`), in Spanish; edit it only if the picture changes in kind.

## Capture a new one

1. Open the home page in the T3 browser or Chrome DevTools, in the light theme, with the live embed loaded.
2. Set the viewport to the width of the layout you want: about 390 px for `widget-mobile.png`, and 1440 px for `widget-desktop.png`.
3. Capture the embed card exactly, with no browser chrome, no page around it and no scrollbar of the page.
4. Save it as a PNG at least twice the card's CSS width (the mobile card is about 300 to 430 px wide, the desktop card about 520 px): for example a device scale of 2. Keep the shape close to the current files: the desktop picture is placed by its height (about 1.07 wide to tall), so a much wider or squarer capture gets cropped; the mobile picture is fitted whole (about 0.85 wide to tall), so a very different shape gets white bands.

## When to refresh

The follower and like counts and the video covers in the picture go stale. Refresh them every few months, or when the profile changes (new logo, handle or bio).

The screenshot is only a picture. The real numbers appear when the live embed loads.
