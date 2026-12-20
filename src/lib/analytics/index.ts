/**
 * The analytics layer. The rest of the site imports only `track` from here (and, for a future
 * consent banner, `grantConsent` and `denyConsent`); it never imports an adapter.
 *
 * The layer is off unless the layout wrote a config into <body> (the build has ANALYTICS=on and at
 * least one service has an ID): `track` then does nothing and nothing is loaded or requested. When it
 * is on, the services load once the page is interactive. With `consentRequired`, nothing loads and
 * every event is dropped (not queued) until `grantConsent()`.
 */
import type { Adapter, Page } from './adapter';
import { type AnalyticsConfig, parseAnalyticsConfig } from './config';
import type { AnalyticsEvent, EventMap, EventName } from './events';

export type { EventMap, EventName } from './events';

export interface Analytics {
  track<N extends EventName>(name: N, data: EventMap[N]): void;
  grantConsent(): void;
  denyConsent(): void;
}

/** How long after the load event the tags wait when the visitor does nothing, in milliseconds. */
export const FALLBACK_DELAY_MS = 5000;

/** The first actions of a visitor that start the tags at once. */
const INTERACTIONS = ['pointerdown', 'keydown'] as const;

/**
 * Runs `run` well after the page is interactive, so the tags never compete with the first paint,
 * the largest paint or the first taps. It waits for the load event, then for the first press or
 * key, or `FALLBACK_DELAY_MS` if there is none, and then for the browser to be idle.
 */
export function afterInteractive(run: () => void, win: Window = window): void {
  let started = false;
  const go = (): void => {
    if (started) return;
    started = true;
    for (const type of INTERACTIONS) win.removeEventListener(type, go, true);
    if (typeof win.requestIdleCallback === 'function')
      win.requestIdleCallback(run);
    else win.setTimeout(run, 200);
  };
  const arm = (): void => {
    for (const type of INTERACTIONS)
      win.addEventListener(type, go, { capture: true, passive: true });
    win.setTimeout(go, FALLBACK_DELAY_MS);
  };
  if (win.document.readyState === 'complete') arm();
  else win.addEventListener('load', arm, { once: true });
}

/**
 * Makes the layer. `schedule` decides when the services load, and `getAdapters` fetches their
 * adapters at that moment (a dynamic import in the page, so a page whose layer is off never loads
 * them). Nothing is loaded or sent while consent is required and not given; a failing adapter
 * never stops the others or the page.
 */
export function createAnalytics(
  config: Pick<AnalyticsConfig, 'consentRequired'>,
  getAdapters: () => Promise<readonly Adapter[]>,
  schedule: (run: () => void) => void,
): Analytics {
  let allowed = !config.consentRequired;
  let scheduled = false;
  let loaded = false;
  let adapters: readonly Adapter[] = [];
  // Events of the moments between the page start and the tags loading. Never holds an event that was dropped.
  let waiting: AnalyticsEvent[] = [];

  const each = (action: (adapter: Adapter) => void): void => {
    for (const adapter of adapters) {
      try {
        action(adapter);
      } catch {
        // A tag that throws must not break the page or the other tags.
      }
    }
  };

  const start = (): void => {
    if (scheduled) return;
    scheduled = true;
    schedule(() => {
      // Refused while the load was waiting for the page: nothing loads, and a later grant starts it again.
      if (!allowed) {
        scheduled = false;
        return;
      }
      void getAdapters().then(
        (found) => {
          // Refused while the adapters were being fetched: same as above.
          if (!allowed) {
            scheduled = false;
            return;
          }
          adapters = found;
          each((adapter) => adapter.load(config.consentRequired));
          // Consent was asked and is given: the services started denied and are now told so.
          if (config.consentRequired)
            each((adapter) => adapter.setConsent(true));
          loaded = true;
          const events = waiting;
          waiting = [];
          for (const event of events) each((adapter) => adapter.send(event));
        },
        () => {
          // The adapters could not be fetched (offline, a blocked file): measuring is lost for this page, the page is not.
          waiting = [];
          loaded = true;
        },
      );
    });
  };

  if (allowed) start();

  return {
    track(name, data) {
      if (!allowed) return;
      const event = { name, data } as AnalyticsEvent;
      if (loaded) each((adapter) => adapter.send(event));
      else waiting.push(event);
    },
    grantConsent() {
      if (allowed) return;
      allowed = true;
      if (loaded) each((adapter) => adapter.setConsent(true));
      else start();
    },
    denyConsent() {
      allowed = false;
      waiting = [];
      if (loaded) each((adapter) => adapter.setConsent(false));
    },
  };
}

/**
 * The layer of the text of data-analytics, or undefined when the text is missing or holds no valid
 * ID (the layer is off).
 */
export function startAnalytics(
  text: string | undefined,
  page: Page = { win: window, doc: document },
): Analytics | undefined {
  const config = parseAnalyticsConfig(text);
  if (config === undefined) return undefined;
  return createAnalytics(
    config,
    async () => (await import('./adapters')).adaptersFor(config, page),
    (run) => afterInteractive(run, page.win),
  );
}

// undefined: not looked at yet. null: looked at, and the layer is off.
let current: Analytics | null | undefined;

/**
 * The page's layer, started by the first call. Page scripts run in the order of the page, so one
 * can call track() before the layout's script has run: starting on first use makes the order
 * not matter.
 */
function layer(): Analytics | null {
  if (current === undefined)
    current = startAnalytics(document.body.dataset.analytics) ?? null;
  return current;
}

/** Reports an event to every service that has an ID. A no-op while the layer is off. */
export function track<N extends EventName>(name: N, data: EventMap[N]): void {
  layer()?.track(name, data);
}

/**
 * The visitor allows measuring: loads the services (when consent was required) and starts sending events.
 * @public Called by the consent banner, which is not built yet.
 */
export function grantConsent(): void {
  layer()?.grantConsent();
}

/**
 * The visitor refuses measuring: no event is sent from now on, and the services that loaded are told.
 * @public Called by the consent banner, which is not built yet.
 */
export function denyConsent(): void {
  layer()?.denyConsent();
}
