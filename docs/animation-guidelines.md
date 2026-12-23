# Animation guidelines

Rules of thumb for any animation in this store, learned while building the reveal and the phone buy bar. What moves today is in [motion.md](motion.md). Numbers here are starting points: the judge is a real phone.

## How to get the feel right

- **Start from a reference and take its real values** (duration, curve, distance, delay, what moves together). Read them from the site, do not guess from watching it. Then tune.
- **Change little per round** and say what changed, as before and after numbers.
- **Try it on a real phone before polishing or reviewing.** Frames and tests show that it works, not how it feels.
- **Make the first try visible.** A change too small or too fast to notice reads as nothing, or as a glitch. Overshoot, then tone down.

## What to move

- **Give each animation a job:** show what arrived, where something went, or that a tap was heard. Without one, leave it still.
- **The more often it is seen, the less it moves.** Controls a visitor uses again and again get short feedback, not a show.
- **Move blocks, not items.** A section's heading, then its whole grid. Card by card looks busy and takes longer.
- **One rhythm on every page.** Here: the first block at once, everything else 100 ms later. More steps on one page make it feel slower than the others.
- **Keep the frame still:** header, footer, breadcrumbs, anything with its own motion (buy bar, drawers), and the controls a visitor keeps coming back to, such as a search bar and category chips. Move what changed: the list.
- **Move the card, not only what is in it.** A frame that stands still while its contents grow looks broken.

## Values

| Choice | Rule of thumb | The reveal |
| --- | --- | --- |
| Size change | The bigger the thing, the smaller the change it needs | From 90% (50% was too much; 85% too, on a large screen) |
| Fade | Never from invisible for a reveal: the page looks empty and slow | From 35% |
| Duration | Feedback 100 to 200 ms; menus and drawers 200 to 500 ms; large reveals 600 to 900 ms | 700 ms (300 ms was abrupt for big blocks) |
| Curve | Ease out for things that arrive; never ease in | `cubic-bezier(0.22, 1, 0.36, 1)` |
| Origin | The middle, so no empty edge opens. A tall block: from its part on the screen | `50% min(50%, 30vh)` |

## Press feedback

- Answer at once and ease back: shrink with no transition, return in about 200 ms. A quick tap on a phone is too short for an eased press to be seen.
- The bigger the thing, the less it shrinks: 93% for buttons, chips and arrow links, 95% full width, 96% for a card (a subtler 95% went unnoticed on small chips), 98% for an FAQ question, a full-width row.
- A text link with no shape to press (the logo, the desktop menu, the breadcrumb, the footer) does not shrink: it dims to 60% at once and returns in 200 ms.
- A card answers to its own link only; a button inside it answers for itself.
- Where only part of a button is drawn, shrink around that part.
- Use `scale`, so a hover lift on `translate` or `transform` still works.

## The first screen

- **No pause.** A wait before the first move reads as a freeze.
- **Start softly there.** A curve that does most of its move at once spends it while the page is still loading. Here: `cubic-bezier(0.4, 0, 0.2, 1)`.
- **Use CSS only.** A script starts after the page is drawn, so things show at full size and then jump back.
- **Watch what arrives late.** A web font or a photo that lands mid-move looks like a glitch.

## On scroll

- Start once the block is well inside the screen (15% up from the bottom), so the move is seen.
- Give a slow scroll a fallback (350 ms), so nothing rests faded at the edge.
- Animate once. What a jump has passed is just there.
- A link to a place on the page must land right: show that block at full size first.

## Motion that follows the finger or the scroll

- Prefer **two states with one animation between them** to many in-between positions.
- A hard flick is about 2500 px/s. Decide ahead by the speed, and make the change shorter the faster the scroll.
- Animate only `transform`, `scale` and `opacity` (for this kind of work, never size, position or `clip-path`): a busy page then does not stall the motion. A phone resizing its address bar is such a busy moment.

## Tools

- **CSS** for moves known in advance. It starts with the first paint and costs nothing to load.
- **A motion library** (Motion) for what CSS does poorly: dragging, springs that can be interrupted, an element that travels between places, long linked sequences.

## Never break the page

- The content never depends on a script to show. With reduced motion and in print it is simply there; without scripts it ends there on its own.
- With reduced motion, remove movement.
- Buttons and links work during the animation.

## Testing

- A test that measures the page waits for the animation to end. A block waiting for its turn looks still.
- To check a move without a screen recording, pause the animations at a set time and take screenshots.
- To compare two pages, measure when each block starts on a throttled phone.
