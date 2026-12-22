/**
 * The inline script of the document head. It sets MOTION_FLAG_CLASS on <html> only when scripting
 * runs, IntersectionObserver and the Web Animations API exist and the visitor has no reduced-motion
 * preference; the stylesheet hides the marked elements while the flag is on. The timer, armed first,
 * removes the flag after SAFETY_NET_MS, so content never stays hidden if the module is slow, blocked
 * or broken. Any error leaves the flag unset. It lives apart from the reveal module so the layout
 * can write it into the page without loading Motion.
 */
import { SAFETY_NET_MS } from './presets';

/** The class on <html> that hides the marked elements until the reveal module takes over. */
export const MOTION_FLAG_CLASS = 'js-motion';

export const MOTION_PREHIDE_SCRIPT = `try{var d=document.documentElement;if('IntersectionObserver' in window&&'animate' in Element.prototype&&(typeof matchMedia!=='function'||!matchMedia('(prefers-reduced-motion: reduce)').matches)){setTimeout(function(){d.classList.remove('${MOTION_FLAG_CLASS}')},${SAFETY_NET_MS});d.classList.add('${MOTION_FLAG_CLASS}')}}catch(e){}`;
