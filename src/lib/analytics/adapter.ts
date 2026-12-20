/** What every service adapter offers the runtime. An adapter is made for one ID and loads nothing until `load()`. */
import type { AnalyticsEvent } from './events';

export interface Adapter {
  /**
   * Adds the service's tag script to the page and starts it. With `consentDenied` the service starts
   * with its consent denied, so nothing is stored until `setConsent(true)`. Sends no event.
   */
  load(consentDenied: boolean): void;
  /** Sends one event under the service's own name. */
  send(event: AnalyticsEvent): void;
  /** Tells the service whether the visitor allows measuring. */
  setConsent(granted: boolean): void;
}

/** The browser parts an adapter touches, passed in so a test can use a fake page. */
export interface Page {
  win: Window;
  doc: Document;
}

/** Appends `<script async src>` to the head, which is the only request an adapter makes by itself. */
export function addScript(doc: Document, src: string): void {
  const script = doc.createElement('script');
  script.async = true;
  script.src = src;
  doc.head.appendChild(script);
}

/** The address a page event reports: the page without its query string or hash. */
export function pageUrl(win: Window): string {
  return win.location.origin + win.location.pathname;
}
