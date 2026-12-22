# Motion: scroll reveals

Each section of the store arrives with a short, deliberate move as it scrolls into view, and the first screen has its own entrance. The reveals use [Motion](https://motion.dev) in its smallest form (`motion/mini`, built on the browser's Web Animations API) and under 6 kB of gzip in all (see "Size", which has almost no room left). The code is in `src/lib/motion/`. It imports nothing from Astro, the settings or the copy, so the folder can be copied to another project (see "Copy to another project").

## The idea

- **Quick, and seen.** An element is nearly in place after about 120 ms, and a long, soft settle follows. The move is large enough to read as a gesture, and it starts just inside the screen, so the visitor sees it begin.
- **The page never waits and never repeats.** Nothing the visitor scrolled past animates, and each element reveals once per page view.
- **The page works without any of it.** No JavaScript, reduced motion, print and a slow or blocked module all show the finished page.

## The easing curves

| Token | Value | Use |
|---|---|---|
| `--ease-expo-out` | `cubic-bezier(0.16, 1, 0.3, 1)` | Every reveal |
| `--ease-quart-out` | `cubic-bezier(0.25, 1, 0.5, 1)` | Quick pages and the catch-up |
| `--ease-pop` | `cubic-bezier(0.34, 1.56, 0.64, 1)` | Small accents only (about 6% overshoot) |

They are in `@theme` in `src/styles/global.css` (Tailwind gets `ease-expo-out` and the others) and in `src/lib/motion/presets.ts` for the scripts. `presets.test.ts` fails if the two differ.

## The moves

The four signature moves are the unmask rise, the cascade, the photo settle and the pop.

| Move | Attribute | What it does | Values |
|---|---|---|---|
| Unmask rise | `data-motion-move="rise"` | A heading rises into place while a clip opens from the top | `translateY(28px)` to none, `clip-path: inset(0 0 100% 0)` to `inset(0 0 0 0)`, opacity .001 to 1 over .75 s expo-out; on a phone, with no clip |
| Cascade | `data-motion-move="cascade"` on the group | The direct children arrive in reading order | Each child `translateY(40px)` to none over .65 s expo-out, 70 ms apart, cut so a batch never waits over 100 ms in all, and opacity 0 to 1 over .12 s quart-out with no wait (see "Cascades") |
| Photo settle | `data-motion-photo` on the image inside a cascading card | The photo eases in from slightly larger | `scale(1.08)` to none over .9 s expo-out, with its card's delay |
| Pop | `data-motion-move="pop"` | A badge or dot lands with a slight overshoot | `scale(.6)` to none, opacity 0 to 1 over .45 s `--ease-pop`, 150 ms delay |

The supporting line of the unmask rise (the eyebrow, the lead or the link that follows a heading) is not a fifth move: it is the rise's own attribute, `data-motion-move="follow"`. It comes 90 ms after the heading with a 16 px rise (`translateY(16px)` to none, opacity 0 to 1 over .6 s expo-out). It triggers on its own, like the heading, at -8%.

Notes for markup:

- A cascade is marked on the group (the `ul`, the grid), and its direct children move, not the group. To bring one block in as a card, put the cascade on a wrapper whose only child is the block. A band or a map is brought in this way, not with `rise`: a cascade child starts as it enters the screen (no margin), while a `rise` on a tall block starts 8% inside it, and at a 100 px wheel step up to about 130 px of the block show blank. So `rise` is for headings, which are short. Where the block is the only child of its section, the cascade goes on the section (the Nosotros bands, the map): the block moves and the section does not, which matters for a section that is a hash target. Forms are never animated (MOTION-SPEC section 6): no move on a form, its fields, or any wrapper around it.
- Do not nest a move inside another that moves the same element. A badge inside a card that cascades is fine: the card and the badge are different elements.
- `SectionHeading` takes `reveal` and marks its own parts: the heading rises, the eyebrow, lead and link follow, and the eyebrow dot becomes a real element that pops. Leave `reveal` off inside a block that reveals as a whole.
- Every value is data in `presets.ts` with a unit test, so a change to a number is a change to one line.

## The hero

The first screen uses CSS only, with no script and no waiting (`.motion-hero-*` in `global.css`):

- the headline does the unmask rise (.8 s);
- the line under it comes 90 ms later and the buttons and chips 180 ms later, each with a 16 px rise;
- the packshots and the product card settle (the packshots from `scale(1.04)`, in 80 ms steps).

The page's largest image or text is never hidden: only `transform` moves on the packshots and the photo, and their opacity is 1 from the first frame. The fill is "backwards", so no clip is left on once the entrance has ended.

## Intensity per page

`Layout.astro` takes a `motion` prop and writes it on `<main data-motion>`.

| Value | Pages | What runs |
|---|---|---|
| `rich` | Inicio, Nosotros, Contacto, 404 | All four moves, on the blocks below the title and the story (see below) |
| `calm` (the default) | Product | Below the buy box only: the related products' heading (rise and follow) and their cascade; no photo settle or pop |
| `quick` | Tienda, categories, search | The cascade only: 24 px, .45 s quart-out, 40 ms apart, cut to a 100 ms batch. The cards "Ver más" shows cascade too, and focus stays where it was. A new sort shows the cards it brings in at once, with no move |

A move the page's intensity does not run is left alone: the element stays visible and still. A missing or unknown value counts as `calm`.

What stays still in the first screen: the product page's buy box and gallery (never marked, whatever the intensity), the Nosotros story (its photo is the largest element, so it is never marked), the Contacto title and the 404 block (no move on them). Other marked blocks can be in the first screen as well, and on a taller or wider screen they reveal on load: at 390×664 the Contacto cards do, and at 768×1024 and 1920×1080 the Contacto cards and the Nosotros values heading do. The forms are never animated, so they are not on that list. A `rich` page's first screen is therefore not entirely still; the blocks that are in it are the ones named here.

## Catch-up and what was jumped past

- **Trigger.** A heading, a supporting line or a badge reveals when its top is 8% inside the bottom of the screen (`TRIGGER_MARGIN`, `0px 0px -8% 0px`), so the visitor sees its move begin.
- **Cascades.** Each cascading card is observed on its own with no margin (`CARD_MARGIN`), so it starts as it enters; a tall card is never left blank while more of it scrolls into view. The cards that trigger in the same frame form one batch, whichever group they belong to, and stagger in reading order with a step of `min(70 ms, 100 ms / (n - 1))`, so a batch of `n` never waits more than 100 ms in all (`min(40 ms, 100 ms / (n - 1))` on a `quick` page). A batch of one has no delay. Cards that trigger in a later frame are a new batch. The two observers (cards, and headings with badges) call back one after the other, so the batch is flushed in a later task, not in the microtask after the first callback: a card and a badge inside it that first show together are one batch in document order, and the badge cannot show its card at once. Only the rise waits for a card's turn: its opacity fades in at once (.12 s quart-out, more than half visible on the first frame), so a card is never left blank while it waits.
- **Catch-up.** An element first seen with its top above the middle of the screen (a jump) plays a shorter version: .3 s quart-out, half the distance, no stagger, no clip and no photo settle.
- **Speed catch-up.** One passive scroll listener keeps the last 100 ms of scroll positions (`speed.ts`); there is no work per frame. When a batch triggers while the page scrolled faster than **800 px/s** over those 100 ms, the whole batch plays the catch-up, with no stagger.
- **Fast-scroll pre-show.** Anything that starts at opacity 0 when it enters is blank for about 70 to 90 ms: the observer's frame, the one-task batch wait, the animation's first frame and the fade to half. At 1250 px/s that is about 100 px, more than a shorter stagger or a catch-up can recover. So a second observer (`PRESHOW_MARGIN`, `0px 0px 50% 0px`) watches every hidden element from half a screen below the bottom edge. If the page scrolls faster than 800 px/s when an element comes within reach, it is **shown at once, with no animation, before it enters**, together with every hidden element before it in document order. An element that comes within reach at normal speed only waits there; if the scroll then speeds up past 800 px/s (the same passive scroll listener checks, with no layout reads), the elements within reach are shown at once. Leaving the reach forgets the element. At normal speed this observer shows nothing, so every move still starts inside the screen. An element shown this way is not played again by its own observer, and a batch waiting to flush skips it.
- **Phones (below `md`, 767.98 px).** The unmask rise drops its `clip-path` (rise and fade only), since a clip is painted on the main thread. At most 6 elements animate at once; an element that triggers while 6 are still running is shown at once. A heading, a card or a badge counts as one element; its fade and its photo do not count apart.
- **Focus.** When focus lands inside an element that is still hidden (Tab into the Offers button from the top of the page), that element and every hidden element before it are shown at once, with no animation. A field never holds focus while it is invisible.
- **Jumped past.** When an element reveals, every earlier element in the document that is still waiting is shown at once, with no animation. A jump can also carry the visitor past targets that no observer ever reports as in view (a jump to the footer, a restored position, an anchor with no target at its destination): they go from below the screen to above it. Two things catch them. An element reported above the screen without ever having been in view (top above the screen, the way the first report of a restored position comes) is shown at once, with everything hidden before it. And when the scroll position moves by more than a screen in one step, one pass over what still waits shows the targets that are entirely above the screen (the pass reads each waiting target's box once, and only for such a jump; a run of small steps, however fast, never triggers it). An element with an empty box (not rendered) is never taken for one above the screen. Nothing animates, so scrolling back up finds nothing hidden.
- **Once only.** Each element reveals once. Nothing replays on the way back up.
- **A new sort.** A page that re-orders the cards it already shows dispatches `SHOW_AT_ONCE_EVENT` (`motion:show-at-once`) on the grid, with the cards on screen as `detail`. The module shows those that are still waiting at once, with no move: a sort brings in cards that were never on screen, and it is not a new arrival. "Ver más" and a new search do not send it, so their cards cascade.
- **Page order.** The order of the cards is read from the page at each reveal, not once at load: a listing moves its cards in the DOM when it sorts or shows more. A batch staggers in reading order, and a reveal passes only the waiting cards that are displayed. A card a listing has not shown is not passed: it keeps its start state until it is shown, and then it cascades in.
- **Clean-up.** When a move ends, the inline `opacity`, `transform` and `clip-path` it wrote are removed. A finished `clip-path` would crop the overhang of the italic headings and the descenders.

## What never moves

The header, the announcement bar, the breadcrumb and the footer; prices and quantities; the product page's buy box and gallery (the compact buy bar has its own move, below); the cart and its drawer, the menu drawer, the search panel; forms and their errors; chips and filters; the photo zoom; toasts and live regions; hover and press states (they keep their own CSS transitions); anything a script draws after load, except the cards that "Ver más" appends to a listing. The module reads the page once when it loads, so what a script adds later is never touched.

## Safe by default

- **No JavaScript.** The markup ships visible. The head script (`prehide.ts`) sets the `js-motion` flag on `<html>` only when scripting runs, `IntersectionObserver` and the Web Animations API exist and the visitor has no reduced-motion preference. While the flag is on, the stylesheet hides the marked elements, so nothing paints and then vanishes.
- **Hand-over.** The module writes each element's start state inline and removes the flag in the same task, so the hand-over never paints. If setting up fails, every element is shown again and the error is rethrown.
- **Safety net.** The head script removes the flag after 3 s. A module that loads later finds the flag gone and does nothing.
- **Reduced motion.** Nothing is hidden or moved, and the module observes nothing. If the visitor turns reduced motion on while the page is open, the module hears the `prefers-reduced-motion` change: everything still waiting is shown at once, running animations are cancelled, the observers are disconnected and its listeners are removed (`initMotion` returns the same function for a caller that wants to stop it). The hero keyframes are under `prefers-reduced-motion: no-preference`.
- **Print.** The module does not run, and a print rule shows every target in its final state (`!important`, since the module writes inline styles).
- **LCP.** The largest element of the first screen is never hidden or clipped. The e2e suite checks the no-JavaScript page, and the lab LCP of Inicio is part of each motion change's acceptance.

## Moving a layout change: `layout-move.ts` and the compact buy bar

Motion's mini build has no layout animation, so `src/lib/motion/layout-move.ts` adds the one thing the product page needs: it moves elements from the box they had to the box they have now, after a layout change that CSS cannot animate. It is **not** part of the reveal module above: the reveal module does not import it, and it imports nothing from the reveal module. Only `src/lib/ui/buy-bar.ts` (called by `product-order.ts`) imports it, so it loads on product pages only.

### The helper

`moveLayout(elements, change, timing)`:

1. reads each element's box on the screen (the box it has now, including a move that is still running);
2. stops the running moves and removes what they wrote inline;
3. calls `change()`, which switches the layout (a data attribute that the stylesheet reads);
4. reads the boxes again;
5. animates each element from the old box to the new one with `animate` from `motion/mini`: the real `width` and `height` (a value that did not change is left out) and a `translate` for the position, **never a `scale`**, which would stretch an icon and the round ends. When a move ends, the inline values are removed, so the stylesheet's box applies again.

An element inside another element of the list is measured from the outer one's corner, so the two moves add up to the path the inner element would have taken alone. A new move that starts while one runs begins from where the elements are on the screen: no snap. With no `timing` the layout just switches (reduced motion). `moveFrames(first, last)` and `within(box, origin)` are the pure parts.

A browser counts a layout shift for an element that a growing box places (a centered icon in a button that widens). Lay such content out at the place it will have in the final layout, whatever the width of its box while it grows, and move it with a transform (see "The glyph rule"). The compact bar is held to a CLS of 0.

### The compact buy bar

Only the `compact` style, only below `md` (767.98 px), and only where `scripting` is enabled: without scripts the bar is the labeled bar. The bar has two layouts, chosen by `data-bar-state` on `[data-product-bar="compact"]`, and the stylesheet draws both (the "Buy bar" rules in `global.css`):

| State | What shows |
|---|---|
| `stuck` | One 48 px row stuck to the bottom of the screen: `[− 1 +] [Agregar al carrito] (◯)`, with the frosted background and top border and the round WhatsApp button |
| `settled` | The labeled bar: the add button took the space of the round one, the WhatsApp button is on its own row with its label, and the frosted background is gone (the page's own color instead). It still sticks to the bottom of the screen |

- **The state** comes from two 1 px markers in the strip under the bar, watched with one IntersectionObserver: the bar settles when either comes on screen and shrinks when either leaves it. It is never taken from the bar's own stuck state, which changes as the bar grows. The markers do not move when the layout switches, so a scroll in one direction changes the state once. The first report sets the state at once; later reports are animated.
  - `land` is where the stuck row lands. Going down the page the bar grows there, about 40 px before the labeled WhatsApp button's place in the page is fully on screen.
  - `leave` is 16 px under the foot of the labeled bar. Going back up, the bar starts to shrink there, while the WhatsApp button is still about 20 px above the edge of the screen. The row then rides down to the bottom of the screen, with the empty strip under it on the way.
- **Never off screen.** The settled bar is sticky too, so its buttons cannot pass under the bottom edge before the move: an IntersectionObserver reports late on a fast flick, and the label takes 0.12 s to fade before the bar moves back.
- **No layout shift.** After the bar comes a strip (`[data-bar-strip]`) of the difference in height between the two layouts, so the bar and the strip always add up to the settled bar's height and nothing below them moves. The strip is empty and not read out; it shrinks to nothing when the bar settles. The markers are placed from its foot by CSS, which is the same place in both layouts.
- **Parts.** The frosted background is its own element (`[data-bar-backdrop]`, behind the bar's content), so that it can grow and fade out. The helper moves the backdrop, the stepper, the add button, the WhatsApp button and the WhatsApp icon (`[data-bar-icon]`).
- **The glyph rule.** The icon and the label sit in `[data-bar-glyph]`, positioned where the settled button will have them (`left: 50cqw`; the bar is a size container) or in the middle of the round button (`stuck`), so nothing inside the button changes position as it widens. The icon glides by a transform. The label stays laid out (hidden) while it is not shown, so the first switch does not pay for shaping its text.
- **Timing** (`buy-bar.ts`, exported and tested): expanding, 0.55 s `--ease-expo-out`, and the label fades in over 0.3 s starting 150 ms later; going back, the label fades out first (0.12 s), then the move runs 0.35 s `--ease-quart-out`. The frame (the backdrop) fades with the move. A request that arrives while the label is fading out brings the label back; one that arrives mid-move starts from where things are.
- **Where the layouts apply.** The script checks the same `(scripting: enabled)` media feature as the stylesheet and does nothing without it, so a browser that lacks it keeps the labeled bar still (no fade of the label or the frame).
- **Overlap.** While the buttons change places they overlap for a moment; the add button is stacked above the WhatsApp button (`z-index: 1`), so a tap in the overlap adds to the cart and the pill slides out from beneath it.
- **Reduced motion** and a screen that is not a phone switch at once. Both buttons are a real link and a real button and work at every moment. The accessible name of the WhatsApp link is "Pedir por WhatsApp" in both states (its `aria-label`), focus stays on the element, and a page with no IntersectionObserver keeps the compact row.

### Size of the helper

The helper alone (`layout-move.ts`, with `motion/mini` and the presets left out): 1,119 B raw, **649 B gzip -9**, **655 B zlib level 9**, 568 B brotli. Budget: 1.5 kB gzip (1,500 B). `buy-bar.ts` with the helper is 3,299 B raw (about 1.7 kB gzip). It adds nothing to the reveal module (see "Size"). In the built site, Vite puts the Motion code that the reveal module and the product script share into one shared chunk (about 10.1 kB raw) that the layout script and the product script both import, so a product page loads Motion once.

## Size

The motion module is `reveal.ts` with everything it imports (`presets.ts`, `speed.ts` and the one part of Motion it uses: `animate` from `motion/mini`), shipped as one deferred module script. The observer wrapper that decides when an element is in view is written in `reveal.ts` with the contract of Motion's `inView` (a returned function is kept and called on leaving); importing `inView` from `motion` costs more bytes than the budget allows. `prehide.ts` is not in it: the layout writes that script into the head.

- **Measured:** an esbuild bundle of `src/lib/motion/reveal.ts` (`--bundle --minify --format=esm`) is 15,032 B raw. Compressed it is **5,945 B** with zlib level 9 (node `zlib.gzipSync`), **5,993 B** with `gzip -9`, and **5,452 B** with brotli quality 11. The gzip binary and zlib differ by a few dozen bytes between machines (a reviewer's gzip gave 6,042 B for an earlier build where mine gave 6,058 B), so quote a range, not a byte.
- **Budget:** 6 kB gzip (6,000 B). The headroom is about **7 B under `gzip -9`**, about 55 B under zlib: there is almost none. A change that adds code to the module, or a Motion upgrade, can break the budget; measure first. The module stays inside it because `reveal.ts` carries its own small observer wrapper and does not import Motion's `inView`, and because a move name is checked by the same function that checks the page's intensity.
- **Where it goes:** about 8.6 kB raw is Motion (the WAAPI animation classes) and about 6.5 kB is this folder.
- **The hybrid `animate`** from `motion` (about 22 kB) must not be imported: it has no place here, and `motion/mini` already covers opacity, transform and clip-path.
- **How to check** after a change: `npx esbuild src/lib/motion/reveal.ts --bundle --minify --format=esm --outfile=m.js`, then `gzip -9 -c m.js | wc -c` and `node -e "console.log(require('zlib').gzipSync(require('fs').readFileSync('m.js'),{level:9}).length)"`. The built Layout script chunk in `dist/_astro/` also holds the touch-prefetch and page-view code, so it reads a little different.

## Tests

- `presets.test.ts`: every number of every move and intensity, the catch-up, and the stylesheet's tokens.
- `speed.test.ts`: the scroll speed over the last 100 ms.
- `prehide.test.ts`: the head script, its conditions and its 3 s timer.
- `reveal.test.ts`: the hand-over, the trigger, catch-up, jumped-past elements, the cascade batches, the speed catch-up, the pre-show, jumps past targets, phones, focus, photos, intensities and the failure paths, with a fake `animate` and a fake observer, plus one test with the real Motion `animate` and a real observer.
- `test/e2e/no-javascript.spec.ts`: with scripts off, nothing marked for a reveal is hidden.
- `test/e2e/motion-jump.spec.ts`: a jump to the footer of Inicio on a short screen shows every target at once, and scrolling back up finds nothing hidden or moving.
- `test/e2e/motion-fast-scroll.spec.ts`: after a fast flick on a phone and a laptop, nothing on the screen is left hidden.
- `test/e2e/motion-reduced.spec.ts`: turning reduced motion on while Inicio is open shows everything at once.
- `test/e2e/motion-focus.spec.ts`: Tab into the Offers button from the top of Inicio, and it is visible at once.
- `test/e2e/motion-other-pages.spec.ts`: the product page marks nothing in its buy box section; "Ver más" starts a Web Animation on the cards it shows and keeps the focus on its button; a new sort starts none and shows its cards at once; the contact form is never hidden or animated, even when a field takes focus; with reduced motion, Tienda, Nosotros, Contacto and a product page show everything.
- `layout-move.test.ts` and `src/lib/ui/buy-bar.test.ts`: the helper's frames and its stop and nesting rules, and the bar's states, timings, interruptions and defaults, with fake rectangles and a fake `animate`.
- `test/e2e/phone-buy-bar.spec.ts` (`@mobile`): the base behaviour of the compact bar, with reduced motion: the stuck row, the switch each way with the WhatsApp button on screen and nothing moving below, the labeled buttons staying on screen on a jump, and both buttons working.

A known small shift: at 320 px wide the add button's label wraps in the compact row and not in the settled one, so its text re-wraps while the button widens (a CLS of about 0.002 at 320 × 568; none at 360 px and wider).

## Copy to another project

The module needs `motion` and any framework that can write a script in the head. Four parts:

1. **The dependency.** `npm install motion`.
2. **The folder.** Copy `src/lib/motion/` (`presets.ts`, `speed.ts`, `prehide.ts`, `reveal.ts`, and their tests if the project has Vitest with happy-dom). `layout-move.ts` is optional: copy it only if the project moves a layout change, and import it only where it is used.
3. **The CSS.** Add to the stylesheet:
   - the three tokens in the theme: `--ease-expo-out: cubic-bezier(0.16, 1, 0.3, 1)`, `--ease-quart-out: cubic-bezier(0.25, 1, 0.5, 1)`, `--ease-pop: cubic-bezier(0.34, 1.56, 0.64, 1)`;
   - the hide rule, while the flag is on:

     ```css
     .js-motion [data-motion-move]:not([data-motion-move="cascade"]),
     .js-motion [data-motion-move="cascade"] > * {
       opacity: 0;
     }
     ```

   - the print rule that shows every target (`opacity: 1 !important; transform: none !important; clip-path: none !important;` on the same selectors, plus `[data-motion-photo]`);
   - the hero keyframes, if the project wants the CSS-only entrance (`hero-unmask`, `hero-rise`, `hero-settle` and the `.motion-hero-*` rules).
4. **The two scripts.** In the document head, before the content: the string `MOTION_PREHIDE_SCRIPT` from `prehide.ts`, written inline (in Astro: `<script is:inline set:html={MOTION_PREHIDE_SCRIPT} />`). At the end of the body, as a module script: `import { initMotion } from './lib/motion/reveal'; initMotion();`.

Then mark the markup (`data-motion-move`, `data-motion-photo`) and put `data-motion="rich"`, `"calm"` or `"quick"` on `<main>`. To change a look, edit the numbers in `presets.ts` and, for the hero, the keyframes in the stylesheet.
