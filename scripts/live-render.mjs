/* eslint-disable no-console */
/**
 * Monte la VRAIE application dans jsdom, avec les VRAIES API (TMDB + Fluxora),
 * pour capturer une erreur de rendu qui n'apparaît qu'après le chargement des données.
 * Usage : node .test/live-render.mjs
 */
import { JSDOM } from 'jsdom';
import React from 'react';

const ROUTE = process.argv[2] || '/';
const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  url: 'https://orion.test' + ROUTE,
  pretendToBeVisual: true,
});
const { window } = dom;
globalThis.window = window;
globalThis.document = window.document;
globalThis.navigator = window.navigator;
for (const k of ['HTMLElement', 'Node', 'Event', 'MouseEvent', 'KeyboardEvent', 'CustomEvent', 'localStorage',
  'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'location', 'history', 'matchMedia',
  'IntersectionObserver', 'ResizeObserver', 'fetch', 'FormData', 'DOMException']) {
  if (k in window) globalThis[k] = window[k];
}
globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 16);
globalThis.cancelAnimationFrame = clearTimeout;
globalThis.matchMedia = window.matchMedia || (() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
globalThis.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
globalThis.scrollTo = () => {};
window.scrollTo = () => {};
// les navigateurs réels ont ces APIs : jsdom non
if (!window.Element.prototype.scrollTo) window.Element.prototype.scrollTo = () => {};
if (!window.Element.prototype.scrollIntoView) window.Element.prototype.scrollIntoView = () => {};
if (!window.Element.prototype.animate) window.Element.prototype.animate = () => ({ cancel() {}, finished: Promise.resolve() });

const errors = [];
const warnings = [];
window.addEventListener('error', (e) => errors.push(`window.error: ${e.message}`));
const origError = console.error;
console.error = (...a) => {
  const txt = a.map((x) => (x && x.stack ? x.stack : String(x))).join(' ');
  if (/not configured to support act|useLayoutEffect/.test(txt)) return;
  errors.push(`console.error: ${txt.split('\n').slice(0, 6).join('\n   ')}`);
};
console.warn = (...a) => { const t = a.join(' '); if (!/Future Flag/.test(t)) warnings.push(t); };

process.on('unhandledRejection', (r) => errors.push(`unhandledRejection: ${r && r.stack ? r.stack : r}`));

const { createRoot } = await import('react-dom/client');
const { act } = await import('react');
const { BrowserRouter } = await import('react-router-dom');
const { LibraryProvider } = await import('../src/context/LibraryContext');
const App = (await import('../src/App')).default;

const root = createRoot(document.getElementById('root'));
try {
  act(() => {
    root.render(
      React.createElement(BrowserRouter, null,
        React.createElement(LibraryProvider, null, React.createElement(App))),
    );
  });
} catch (e) {
  errors.push(`render initial: ${e.stack}`);
}

// laisse les fetch se terminer et les effets tourner
for (let i = 0; i < 40; i += 1) {
  await act(async () => { await new Promise((r) => setTimeout(r, 400)); });
}

const html = document.getElementById('root').innerHTML;
const text = (document.getElementById('root').textContent || '').replace(/\s+/g, ' ').trim();

console.log(`\n=== route ${ROUTE} ===`);
console.log(`DOM : ${html.length} octets | texte : ${text.length} caractères`);
console.log(`début du texte : « ${text.slice(0, 180)} »`);
console.log(`indice de chargement encore affiché : ${/Chargement|chargement|Loader/.test(html)}`);
console.log(`cartes rendues : ${document.querySelectorAll('.media-card').length} | rails : ${document.querySelectorAll('.media-rail').length} | chaînes : ${document.querySelectorAll('.ch-card').length}`);
if (warnings.length) console.log(`\nAvertissements :\n - ${warnings.slice(0, 8).join('\n - ')}`);
if (errors.length) {
  console.log(`\n❌ ${errors.length} erreur(s) :`);
  for (const e of errors.slice(0, 6)) console.log(` - ${e}`);
  process.exit(1);
}
console.log('\n✅ aucun erreur de rendu');
process.exit(0);
