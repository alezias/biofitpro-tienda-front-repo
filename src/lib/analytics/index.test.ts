import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Adapter } from './adapter';
import {
  afterInteractive,
  createAnalytics,
  FALLBACK_DELAY_MS,
  startAnalytics,
} from './index';
import { fakePage } from './test/fake-page';

const PAGE_VIEW = { path: '/', title: 'Inicio' };
const SEARCH = { query: 'proteína' };

/** An adapter that records what the layer asks of it, as a list of strings. */
function makeAdapter(
  name: string,
  log: string[],
  failOn?: 'load' | 'send',
): Adapter {
  return {
    load: (denied) => {
      if (failOn === 'load') throw new Error('load failed');
      log.push(`${name}:load:${denied}`);
    },
    send: (event) => {
      if (failOn === 'send') throw new Error('send failed');
      log.push(`${name}:send:${event.name}`);
    },
    setConsent: (granted) => {
      log.push(`${name}:consent:${granted}`);
    },
  };
}

/** The layer over adapters that are ready as soon as they are asked for. */
function createLayer(
  config: { consentRequired: boolean },
  adapters: Adapter[],
  schedule: (run: () => void) => void,
) {
  return createAnalytics(config, async () => adapters, schedule);
}

/** Lets the promises of the layer settle. */
const settled = (): Promise<void> => new Promise((done) => setTimeout(done, 0));

/** A scheduler the test runs by hand, like the browser's "page is interactive". */
function manualSchedule() {
  const runs: (() => void)[] = [];
  return {
    schedule: (run: () => void) => runs.push(run),
    runs,
    fire: async () => {
      runs.shift()?.();
      await settled();
    },
  };
}

describe('createAnalytics without consent', () => {
  it('holds events until the page is interactive, then loads and sends them in order', async () => {
    const log: string[] = [];
    const timer = manualSchedule();
    const layer = createLayer(
      { consentRequired: false },
      [makeAdapter('a', log), makeAdapter('b', log)],
      timer.schedule,
    );
    layer.track('page_view', PAGE_VIEW);
    layer.track('search', SEARCH);
    expect(log).toEqual([]);
    await timer.fire();
    expect(log).toEqual([
      'a:load:false',
      'b:load:false',
      'a:send:page_view',
      'b:send:page_view',
      'a:send:search',
      'b:send:search',
    ]);
  });

  it('sends each event to each adapter once, at once, after the load', async () => {
    const log: string[] = [];
    const timer = manualSchedule();
    const layer = createLayer(
      { consentRequired: false },
      [makeAdapter('a', log), makeAdapter('b', log)],
      timer.schedule,
    );
    await timer.fire();
    log.length = 0;
    layer.track('add_to_cart', { items: [], value: 0, currency: 'USD' });
    expect(log).toEqual(['a:send:add_to_cart', 'b:send:add_to_cart']);
  });

  it('schedules the load once', async () => {
    const timer = manualSchedule();
    const layer = createLayer({ consentRequired: false }, [], timer.schedule);
    layer.track('search', SEARCH);
    layer.grantConsent();
    expect(timer.runs).toHaveLength(1);
  });

  it('does not call setConsent when consent is not required', async () => {
    const log: string[] = [];
    const timer = manualSchedule();
    createLayer(
      { consentRequired: false },
      [makeAdapter('a', log)],
      timer.schedule,
    );
    await timer.fire();
    expect(log).toEqual(['a:load:false']);
  });

  it('keeps going when one adapter fails to load or to send', async () => {
    const log: string[] = [];
    const timer = manualSchedule();
    const layer = createLayer(
      { consentRequired: false },
      [makeAdapter('bad', log, 'load'), makeAdapter('ok', log)],
      timer.schedule,
    );
    layer.track('search', SEARCH);
    await timer.fire();
    expect(log).toEqual(['ok:load:false', 'bad:send:search', 'ok:send:search']);
    const log2: string[] = [];
    const timer2 = manualSchedule();
    const layer2 = createLayer(
      { consentRequired: false },
      [makeAdapter('bad', log2, 'send'), makeAdapter('ok', log2)],
      timer2.schedule,
    );
    await timer2.fire();
    layer2.track('search', SEARCH);
    expect(log2).toEqual(['bad:load:false', 'ok:load:false', 'ok:send:search']);
  });

  it('stops sending after denyConsent and tells the loaded services', async () => {
    const log: string[] = [];
    const timer = manualSchedule();
    const layer = createLayer(
      { consentRequired: false },
      [makeAdapter('a', log)],
      timer.schedule,
    );
    await timer.fire();
    log.length = 0;
    layer.denyConsent();
    layer.track('search', SEARCH);
    expect(log).toEqual(['a:consent:false']);
    layer.grantConsent();
    layer.track('search', SEARCH);
    expect(log).toEqual(['a:consent:false', 'a:consent:true', 'a:send:search']);
  });

  it('drops the events held before the load when consent is denied, and does not load', async () => {
    const log: string[] = [];
    const timer = manualSchedule();
    const layer = createLayer(
      { consentRequired: false },
      [makeAdapter('a', log)],
      timer.schedule,
    );
    layer.track('search', SEARCH);
    layer.denyConsent();
    await timer.fire();
    expect(log).toEqual([]);
    layer.grantConsent();
    expect(timer.runs).toHaveLength(1);
    await timer.fire();
    layer.track('page_view', PAGE_VIEW);
    expect(log).toEqual(['a:load:false', 'a:send:page_view']);
  });
});

describe('createAnalytics with consent required', () => {
  it('loads nothing and sends nothing before consent, and does not queue what it drops', async () => {
    const log: string[] = [];
    const timer = manualSchedule();
    const layer = createLayer(
      { consentRequired: true },
      [makeAdapter('a', log)],
      timer.schedule,
    );
    layer.track('page_view', PAGE_VIEW);
    layer.track('search', SEARCH);
    expect(timer.runs).toHaveLength(0);
    layer.grantConsent();
    await timer.fire();
    expect(log).toEqual(['a:load:true', 'a:consent:true']);
  });

  it('sends events after the consent, once the services have loaded', async () => {
    const log: string[] = [];
    const timer = manualSchedule();
    const layer = createLayer(
      { consentRequired: true },
      [makeAdapter('a', log)],
      timer.schedule,
    );
    layer.grantConsent();
    layer.track('search', SEARCH);
    await timer.fire();
    layer.track('page_view', PAGE_VIEW);
    expect(log).toEqual([
      'a:load:true',
      'a:consent:true',
      'a:send:search',
      'a:send:page_view',
    ]);
  });

  it('does nothing when consent is denied before it is given', async () => {
    const log: string[] = [];
    const timer = manualSchedule();
    const layer = createLayer(
      { consentRequired: true },
      [makeAdapter('a', log)],
      timer.schedule,
    );
    layer.denyConsent();
    layer.track('search', SEARCH);
    expect(timer.runs).toHaveLength(0);
    expect(log).toEqual([]);
  });

  it('withdraws consent that was given, and gives it again', async () => {
    const log: string[] = [];
    const timer = manualSchedule();
    const layer = createLayer(
      { consentRequired: true },
      [makeAdapter('a', log)],
      timer.schedule,
    );
    layer.grantConsent();
    await timer.fire();
    log.length = 0;
    layer.denyConsent();
    layer.track('search', SEARCH);
    layer.grantConsent();
    layer.track('search', SEARCH);
    expect(log).toEqual(['a:consent:false', 'a:consent:true', 'a:send:search']);
  });

  it('does not load services when consent is withdrawn while the load waits for the page', async () => {
    const log: string[] = [];
    const timer = manualSchedule();
    const layer = createLayer(
      { consentRequired: true },
      [makeAdapter('a', log)],
      timer.schedule,
    );
    layer.grantConsent();
    layer.denyConsent();
    await timer.fire();
    expect(log).toEqual([]);
  });
});

describe('the adapters are fetched late', () => {
  it('fetches them only when the load runs, not when the layer is made', async () => {
    const timer = manualSchedule();
    const getAdapters = vi.fn(async () => []);
    createAnalytics({ consentRequired: false }, getAdapters, timer.schedule);
    expect(getAdapters).not.toHaveBeenCalled();
    await timer.fire();
    expect(getAdapters).toHaveBeenCalledTimes(1);
  });

  it('keeps the page working and drops the events when they cannot be fetched', async () => {
    const timer = manualSchedule();
    const layer = createAnalytics(
      { consentRequired: false },
      () => Promise.reject(new Error('offline')),
      timer.schedule,
    );
    layer.track('search', SEARCH);
    await timer.fire();
    expect(() => layer.track('search', SEARCH)).not.toThrow();
  });

  it('does not load when consent is withdrawn while they are being fetched', async () => {
    const log: string[] = [];
    const timer = manualSchedule();
    const layer = createAnalytics(
      { consentRequired: true },
      async () => [makeAdapter('a', log)],
      timer.schedule,
    );
    layer.grantConsent();
    timer.runs.shift()?.();
    layer.denyConsent();
    await settled();
    expect(log).toEqual([]);
    layer.grantConsent();
    await timer.fire();
    expect(log).toEqual(['a:load:true', 'a:consent:true']);
  });
});

describe('startAnalytics', () => {
  it.each([undefined, 'nope', '{}', '{"ga4Id":"bad"}'])(
    'is off for %j',
    (text) => {
      expect(startAnalytics(text, fakePage())).toBeUndefined();
    },
  );

  it('makes a layer for a valid config, which loads nothing before the page is interactive', () => {
    const page = fakePage();
    const listeners: string[] = [];
    (page.win as unknown as Record<string, unknown>).document = {
      readyState: 'loading',
    };
    (page.win as unknown as Record<string, unknown>).addEventListener = (
      type: string,
    ) => listeners.push(type);
    const layer = startAnalytics('{"ga4Id":"G-ABC123XYZ9"}', page);
    layer?.track('page_view', PAGE_VIEW);
    expect(layer).toBeDefined();
    expect(page.scripts).toEqual([]);
    expect(listeners).toEqual(['load']);
  });
});

describe('afterInteractive', () => {
  /** A window whose listeners, timers and idle callbacks the test fires by hand. */
  function fakeWindow(readyState: string, idle: boolean) {
    const listeners = new Map<string, ((event?: unknown) => void)[]>();
    const removed: string[] = [];
    const timers: { run: () => void; ms: number }[] = [];
    const idles: (() => void)[] = [];
    const win = {
      document: { readyState },
      addEventListener: (type: string, handler: () => void) => {
        listeners.set(type, [...(listeners.get(type) ?? []), handler]);
      },
      removeEventListener: (
        type: string,
        _handler: () => void,
        capture: unknown,
      ) => {
        removed.push(`${type}:${String(capture)}`);
      },
      setTimeout: (run: () => void, ms: number) => timers.push({ run, ms }),
      ...(idle
        ? { requestIdleCallback: (run: () => void) => idles.push(run) }
        : {}),
    };
    return {
      win: win as unknown as Window,
      listeners,
      removed,
      timers,
      idles,
      emit: (type: string) => {
        for (const handler of listeners.get(type) ?? []) handler();
      },
    };
  }

  it('waits for the load event while the page is loading, and starts nothing before it', () => {
    const w = fakeWindow('interactive', true);
    const run = vi.fn();
    afterInteractive(run, w.win);
    expect([...w.listeners.keys()]).toEqual(['load']);
    expect(w.timers).toEqual([]);
    w.emit('load');
    expect([...w.listeners.keys()].sort()).toEqual([
      'keydown',
      'load',
      'pointerdown',
    ]);
    expect(w.timers.map((t) => t.ms)).toEqual([5000]);
    expect(run).not.toHaveBeenCalled();
  });

  it('arms at once when the page has loaded', () => {
    const w = fakeWindow('complete', true);
    afterInteractive(vi.fn(), w.win);
    expect([...w.listeners.keys()].sort()).toEqual(['keydown', 'pointerdown']);
    expect(w.timers.map((t) => t.ms)).toEqual([5000]);
  });

  it.each(['pointerdown', 'keydown'])(
    'starts at the next idle moment on a %s',
    (type) => {
      const w = fakeWindow('complete', true);
      const run = vi.fn();
      afterInteractive(run, w.win);
      w.emit(type);
      expect(run).not.toHaveBeenCalled();
      expect(w.idles).toHaveLength(1);
      w.idles[0]?.();
      expect(run).toHaveBeenCalledTimes(1);
      expect(w.removed.sort()).toEqual(['keydown:true', 'pointerdown:true']);
    },
  );

  it('starts after 5 seconds when the visitor does nothing', () => {
    const w = fakeWindow('complete', true);
    const run = vi.fn();
    afterInteractive(run, w.win);
    w.timers[0]?.run();
    w.idles[0]?.();
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('starts once, whichever comes first, and the late timer does nothing', () => {
    const w = fakeWindow('complete', true);
    const run = vi.fn();
    afterInteractive(run, w.win);
    w.emit('pointerdown');
    w.emit('keydown');
    w.timers[0]?.run();
    expect(w.idles).toHaveLength(1);
    w.idles[0]?.();
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('uses a 200 ms timer where there is no idle callback', () => {
    const w = fakeWindow('complete', false);
    const run = vi.fn();
    afterInteractive(run, w.win);
    w.emit('keydown');
    expect(w.timers.map((t) => t.ms)).toEqual([5000, 200]);
    w.timers[1]?.run();
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('keeps its delay at 5 seconds', () => {
    expect(FALLBACK_DELAY_MS).toBe(5000);
  });
});

describe('the page layer', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  async function loadModule(attribute: string | undefined) {
    vi.resetModules();
    const scripts: string[] = [];
    vi.stubGlobal('document', {
      body: {
        dataset: attribute === undefined ? {} : { analytics: attribute },
      },
      readyState: 'complete',
      createElement: () => ({}),
      head: { appendChild: (s: { src: string }) => scripts.push(s.src) },
    });
    vi.stubGlobal('window', {
      document: { readyState: 'complete' },
      location: { origin: 'https://tienda.example', pathname: '/' },
      requestIdleCallback: (run: () => void) => run(),
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      setTimeout: (run: () => void) => run(),
    });
    const module = await import('./index');
    return { module, scripts };
  }

  it('does nothing and requests nothing when <body> has no config', async () => {
    const { module, scripts } = await loadModule(undefined);
    module.track('page_view', PAGE_VIEW);
    module.grantConsent();
    module.denyConsent();
    expect(scripts).toEqual([]);
  });

  it('starts from <body> on the first track(), whatever order the page scripts run in', async () => {
    const { module, scripts } = await loadModule('{"ga4Id":"G-ABC123XYZ9"}');
    expect(scripts).toEqual([]);
    module.track('view_item', { items: [], value: 0, currency: 'USD' });
    await vi.waitFor(() =>
      expect(scripts).toEqual([
        'https://www.googletagmanager.com/gtag/js?id=G-ABC123XYZ9',
      ]),
    );
  });

  it('holds back with consent required until grantConsent()', async () => {
    const { module, scripts } = await loadModule(
      '{"ga4Id":"G-ABC123XYZ9","consentRequired":true}',
    );
    module.track('page_view', PAGE_VIEW);
    expect(scripts).toEqual([]);
    module.grantConsent();
    await vi.waitFor(() => expect(scripts).toHaveLength(1));
    module.denyConsent();
  });
});
