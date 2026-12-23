# Motion

Every page has one reveal: blocks **grow in**. The rules behind it, for any animation, are in [animation-guidelines.md](animation-guidelines.md).

## Grow in

A block starts at 90% of its size and 35% of its opacity, and grows to full in 700 ms: on `cubic-bezier(0.22, 1, 0.36, 1)` as it scrolls in, and on the softer-starting `cubic-bezier(0.4, 0, 0.2, 1)` on the first screen. The fade starts part way, so a waiting block can be seen and the page never looks empty. The look is in `src/styles/motion.css` ("Things arrive"), its amounts and curves in `src/styles/theme.css`, and the scroll part in `src/lib/ui/grow.ts`.

- **What is a block.** A section's heading with its link, then its whole grid or list as one piece. Mark the group with `data-grow`, never each card in it. On the product page: the photo, the name with its price, the flavors, the benefits, the assurance row and the description. The buy bar stays still on a phone, where it has its own motion, and arrives with the details from `md` up. On the Tienda pages only the sort row and then the product grid grow: the search bar, the title banner and the category chips stay still. The header, the footer and the breadcrumb stay still.
- **On the first screen.** The stylesheet alone grows the blocks, from the first paint. There is no pause, which would read as a freeze. Every page has the same two beats: the first block (`data-grow="1"`: the hero text, the product photo, the sort row, or the page title) moves at once, and every other block (`data-grow`) moves together 100 ms later. The curve starts softly, so the move is not spent while the page is still loading. A block with no number starts with the second.
- **On scroll.** The script holds the blocks below the screen. One grows once its top is 15% of the screen above the bottom edge (`LINE`), or 350 ms after it entered on a slow scroll (`LINGER_MS`). Blocks that come in together follow each other by 100 ms. Each block grows once.
- **Jumps.** A block a jump has passed is shown at full size, and so is the FAQ when a link opens one of its questions, so the link lands in the right place.
- **With reduced motion and in print** everything is at full size. **Without scripts** the first screen still grows in from the stylesheet, and nothing below it is held back.

## What else moves

- **Hover.** Buttons, cards, tiles and chips use CSS transitions of 150 to 300 ms (`motion-safe:` utilities in the components, and `.motion-btn` in `src/styles/motion.css`), with the soft ease `--ease-soft`.
- **Press.** While held, a button or a chip shrinks to 93% (a full-width button to 95%), a clickable card or menu row to 96% and an FAQ question to 98%, at once, and eases back in 200 ms. Buttons take part by being buttons; a link takes part with `data-press="chip"` or `data-press="card"`, and a FAQ question with `data-press="row"`. A text link with no shape to press (the logo, the desktop menu, the breadcrumb, the footer) takes `data-press="dim"`: it dims to 60% at once instead, and returns in 200 ms ("Press" in `motion.css`; the sizes and the time are the `--press-*` and `--duration-press` tokens of `theme.css`).
- **Drawers.** The cart and the menu slide in with a CSS transition; the cart's header count pops when a line is added.
- **Search panel, FAQ and photo zoom.** The search panel fades in as it opens, the FAQ answer unfolds to its height and its plus turns into a minus, and the product photo zooms in with a transition.
- **The listing.** "Ver más productos" grows its new cards in together, from 90% size and 35% opacity, in 400 ms on `cubic-bezier(0.22, 1, 0.36, 1)`; the cards already shown stay still. A sort grows in every card on screen the same way. Neither moves on the first load or when a search fills the list. Back to a Tienda page shows it as it was left: no grow-in, and no page reveal (`data-listing-restored`, set before the first paint). They are played with the Web Animations API from `src/lib/ui/listing.ts`, not with the `data-grow` reveal, which the grid keeps.
- **Prefetch.** Links are prefetched on hover, and on a screen with no hover the category chips are prefetched as they scroll into view (`src/lib/ui/touch-prefetch.ts`).
- **The compact buy bar** on the product page, below.

All of it is under `prefers-reduced-motion: no-preference` or has a `motion-reduce` rule, and a catch-all rule at the end of `motion.css` shortens every transition and animation for a visitor who asked for reduced motion.

## The compact buy bar

Only the `compact` style of the product page, only below `md` (767.98 px), and only where `scripting` is enabled: without scripts the bar is the labeled bar. `src/lib/ui/buy-bar.ts` (called by `product-order.ts`) and the "Buy bar" rules in `buy-bar.css` are all of it. It uses no animation library.

Stuck to the bottom of the screen the bar is one row, `[Pedir ya] [Agregar al carrito]`; in its place in the page it is the quantity picker and the add button, with "Pedir solo este producto" on its own row. A quantity above one still counts when stuck, and the add button then says it ("Agregar 2 al carrito"). It has those **two states only** (`data-bar-state`: `stuck` or `settled`) and one animation between them, which happens at the bottom edge of the screen:

- **When.** `buy-bar.ts` reads the gap between the bottom edge of the screen and the bar's place in the page, from a mark after the bar (`[data-bar-land]`). Coming down to the edge it becomes compact `EDGE` (12 px) early plus a look-ahead at the current scroll speed, so a slow drag changes at the edge and a flick has the change under way when it lands. Going down the page it becomes labeled once the place is `LIFT` (4 px) above the edge. A change of direction has to travel `TURN` (12 px) first. A bar that changed early and stopped more than `EDGE + TURN` (24 px) short, or that changed before a lift that never came, changes back after `STOPPED_AFTER` (200 ms).
- **Speed.** Up to 1 px/ms (`FAST_FROM`) the change is the slow one; from 2.2 px/ms (`FAST_AT`) the fast one; between them it blends with no step (`SLOW` and `FAST` in the script):

  | | Slow | Fast |
  | --- | --- | --- |
  | Look-ahead coming down | 100 ms, at most 260 px | 210 ms, at most 60% of the screen's height |
  | Head start before a lift | none | 70 ms (`LIFT_AHEAD_MS`) |
  | Duration | 340 ms | 200 ms |
  | Curve | `cubic-bezier(0.4, 0.05, 0.2, 1)`, starts slow | `cubic-bezier(0.2, 0.55, 0.3, 1)`, starts fast |

  The script writes the duration and the curve (`--buy-bar-time`, `--buy-bar-ease`) once per change, with the state.
- **How.** CSS transitions, so a reversal starts from where the parts are. Every part shares the timing; the fades are faster: a label that leaves fades at once and the one that arrives overlaps it. The two WhatsApp labels also move with the middle of the button, so the words glide instead of vanishing in one place and showing up in another.
- **Compositor only.** The bar is the labeled bar's height and sticky in both states, so nothing around it moves. Only `transform` and `opacity` animate, so a busy main thread (the address bar resizing the page) does not stall the change. No `visibility` transition: one of them keeps the whole change on the main thread and it stutters. What a state does not show is faded, and `buy-bar.ts` takes it out of reach (`inert`) and of the button's name (`aria-hidden`). The picker fades out early, in the first quarter of the change. Stuck, the picker fades out as it drops, the add button drops to the row, and the background (solid, with no blur) with it. The short WhatsApp button takes 44% of the row, more than the picker (114 px), so that both labels have about the same space around them; the add button gives up the difference at its left end as it drops, and the WhatsApp button narrows from its right end, so it ends on the left and nothing crosses the row. Each button narrows by sliding its color (`[data-bar-fill]`) inside its own pill, which hides what slides out. The see-through box above the row and the hidden parts of the buttons let taps through.
- **Overlap.** The add button is stacked above the WhatsApp button (`z-index: 1`), so a tap in the overlap adds to the cart.
- **Focus.** A narrowed button's own ring would outline its full width, so a stuck bar draws it around the visible part.
- **Reduced motion** switches at once, with no look-ahead. Both buttons are a real link and a real button and work at every moment. A button's accessible name is the text it shows: the label that is not shown is `aria-hidden`.
- **Overscroll.** The browser's stretch at the top of the page would push the stuck bar off the screen. While the page is scrolled or moving the script marks `<html data-page-scrolled>`, which sets `overscroll-behavior-y: none` on a phone; `TOP_REST` (300 ms) after it rests at the top the mark goes, so pull to refresh works.
- **Where the layouts apply.** The script checks the same `(scripting: enabled)` media feature as the stylesheet and does nothing without it.

## Tests

- `src/lib/ui/grow.test.ts` and `test/e2e/grow.spec.ts`: what waits, what makes it grow, and reduced motion.
- `src/lib/ui/listing.test.ts`: the grow-in of "Ver más" and of a sort, that the first load and a search play nothing, and reduced motion.
- `src/lib/ui/buy-bar.test.ts`: the choice of state (edge, look-ahead, trembling), the timing by speed, the overscroll mark, reduced motion and the labeled fallback.
- `test/e2e/phone-buy-bar.spec.ts` (`@mobile`): labeled above the edge and compact once stuck with nothing moving below, the buttons staying on screen on a jump, and both buttons working.
- `test/e2e/no-javascript.spec.ts`: with scripts off, every page shows its heading and its sections in full.
