/**
 * Environnement DOM pour les suites de tests.
 *
 * ⚠ Ce module DOIT être le premier importé par un harnais, avant toute
 * chaîne qui charge react-router-dom (donc react-dom). Raison : react-router-dom
 * fait `import * as ReactDOM from 'react-dom'`, et react-dom calcule à
 * l'initialisation ses drapeaux de détection (`canUseDOM`,
 * `isInputEventSupported`). Si `globalThis.document` n'existe pas encore,
 * React se croit en environnement sans DOM et tombe sur son polyfill IE :
 * les `onChange` ne se déclenchent plus et `attachEvent` explose.
 * Les tests de clic passaient donc, mais aucun test de saisie n'aurait pu marcher.
 */
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  url: 'https://orion.test/',
  pretendToBeVisual: true,
});

const { window } = dom;
globalThis.window = window;
globalThis.document = window.document;
globalThis.navigator = window.navigator;
for (const k of ['HTMLElement', 'Element', 'Node', 'Event', 'MouseEvent', 'KeyboardEvent', 'CustomEvent', 'FocusEvent', 'InputEvent', 'localStorage', 'sessionStorage', 'getComputedStyle', 'history', 'location', 'matchMedia', 'DOMParser']) {
  if (k in window) globalThis[k] = window[k];
}
globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 16);
globalThis.cancelAnimationFrame = clearTimeout;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
window.scrollTo = () => {};
window.HTMLElement.prototype.scrollIntoView = window.HTMLElement.prototype.scrollIntoView || (() => {});
window.matchMedia = window.matchMedia
  || ((q) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
window.IntersectionObserver = window.IntersectionObserver || class { observe() {} unobserve() {} disconnect() {} };
window.ResizeObserver = window.ResizeObserver || class { observe() {} unobserve() {} disconnect() {} };
globalThis.IntersectionObserver = window.IntersectionObserver;
globalThis.ResizeObserver = window.ResizeObserver;

export { dom, window };
export const { document, localStorage } = window;
