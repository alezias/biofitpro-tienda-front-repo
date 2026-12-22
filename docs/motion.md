# Motion

The store has no scroll reveals and no entrance animation: every page shows its content at once, with no script and no hidden start state. They were removed on purpose, and any new reveal starts from this clean page.

## What still moves

- **Hover and press.** Buttons, cards, tiles and chips use CSS transitions of 150 to 300 ms (`motion-safe:` utilities in the components, and `.motion-btn` in `src/styles/global.css`), with the soft ease `--ease-soft`.
- **Drawers.** The cart and the menu slide in with a CSS transition; the cart's header count pops when a line is added.
- **Search panel, FAQ and photo zoom.** The search panel fades in as it opens, the FAQ answer unfolds to its height and its plus turns into a minus, and the product photo zooms in with a transition.
- **Prefetch.** Links are prefetched on hover, and on a screen with no hover the category chips are prefetched as they scroll into view (`src/lib/ui/touch-prefetch.ts`).
- **The compact buy bar** on the product page, below.

All of it is under `prefers-reduced-motion: no-preference` or has a `motion-reduce` rule, and a catch-all rule at the end of `global.css` shortens every transition and animation for a visitor who asked for reduced motion.

## The compact buy bar

Only the `compact` style of the product page, only below `md` (767.98 px), and only where `scripting` is enabled: without scripts the bar is the labeled bar. `src/lib/ui/buy-bar.ts` (called by `product-order.ts`) and the "Buy bar" rules in `global.css` are all of it. It uses no animation library.

Stuck to the bottom of the screen the bar is one row, `[− 1 +] [Agregar al carrito] (◯)`; in its place in the page it is the labeled bar, with "Pedir por WhatsApp" on its own row. It has those **two states only** (`data-bar-state`: `stuck` or `settled`) and one animation between them, which happens at the bottom edge of the screen:

- **When.** `buy-bar.ts` reads the gap between the bottom edge of the screen and the bar's place in the page, from a mark after the bar (`[data-bar-land]`). At 0 or less the bar is stuck. Coming down to the edge it becomes compact `EDGE` (12 px) early plus a look-ahead of `LOOK_AHEAD_MS` (100 ms) at the current scroll speed, at most `MAX_LOOK_AHEAD` (260 px), so a slow drag changes at the edge and a flick has the change under way when it lands. Going down the page it becomes labeled once the place is `LIFT` (4 px) above the edge. A change of direction has to travel `TURN` (12 px) first. A bar that changed early and stopped more than `EDGE + TURN` (24 px) short changes back after `STOPPED_AFTER` (200 ms).
- **How.** CSS transitions, so a reversal starts from where the parts are: `--buy-bar-move` (420 ms, `cubic-bezier(0.4, 0.05, 0.2, 1)`, no bounce) for every part; the label fades faster and comes back after the button has room.
- **No layout.** The bar is the labeled bar's height and sticky in both states, so nothing around it moves. Stuck, the stepper and the add button drop onto the lower row (`transform`), the add button and the WhatsApp button are clipped (`clip-path`: to make room, and to a circle at the right end), the icon and the add label slide, and the frosted background shrinks to the row. Only `transform`, `clip-path` and `opacity` animate. The see-through box above the row lets taps through.
- **Overlap.** The add button is stacked above the WhatsApp button (`z-index: 1`), so a tap in the overlap adds to the cart.
- **Focus.** A clipped button cannot show its own ring, so a stuck bar draws it around the visible part.
- **Reduced motion** switches at once, with no look-ahead. Both buttons are a real link and a real button and work at every moment, and the WhatsApp link's name is "Pedir por WhatsApp" in both states (its `aria-label`).
- **Where the layouts apply.** The script checks the same `(scripting: enabled)` media feature as the stylesheet and does nothing without it.

## Tests

- `src/lib/ui/buy-bar.test.ts`: the choice of state (edge, look-ahead, trembling), reduced motion and the labeled fallback.
- `test/e2e/phone-buy-bar.spec.ts` (`@mobile`): labeled above the edge and compact once stuck with nothing moving below, the buttons staying on screen on a jump, and both buttons working.
- `test/e2e/no-javascript.spec.ts`: with scripts off, every page shows its heading and its sections in full.
