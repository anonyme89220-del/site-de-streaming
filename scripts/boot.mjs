/* eslint-disable no-console */
/**
 * Filet anti-« écran noir » : monte le VRAI <App/> avec createRoot (effets +
 * vraies réponses réseau) sur chaque route. Un composant qui appelle des hooks
 * en nombre variable (early-return au milieu des hooks) fait planter React en
 * production : c'est exactement ce test qui doit le prendre.
 *
 *   node scripts/boot.mjs /tv
 */
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { JSDOM, VirtualConsole } from 'jsdom';

const route = process.argv[2] || '/';
execSync('mkdir -p .test/cache', { cwd: new URL('.', import.meta.url).pathname });
process.env.NODE_ENV = 'production';

const dom = new JSDOM(readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8'), {
  url: `https://orion.test${route}`,
  pretendToBeVisual: true,
  virtualConsole: new VirtualConsole(), // ignore le bruit jsdom, on garde nos erreurs
});
const g = globalThis;
g.window = dom.window;
g.document = dom.window.document;
for (const k of ['navigator', 'location', 'localStorage', 'getComputedStyle', 'history', 'scrollTo', 'scrollBy']) {
  g[k] = dom.window[k]?.bind?.(dom.window) ?? (() => {});
}
for (const k of ['HTMLElement', 'Element', 'Node', 'Event', 'MouseEvent', 'KeyboardEvent', 'CustomEvent', 'DOMParser']) {
  g[k] = dom.window[k];
}
g.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
g.cancelAnimationFrame = clearTimeout;
g.IS_REACT_ACT_ENVIRONMENT = true;
g.fetch = dom.window.fetch?.bind(dom.window) ?? fetch;

const errors = [];
// Artefacts du harnais jsdom (pas des bugs de l'app) : à ne pas comter comme échec.
const BENIGN = /not configured to support act|Not implemented: Window's scroll|Each child in a list|importing createRoot from "react-dom"|React Router Future Flag/i;
dom.window.addEventListener('error', (e) => errors.push(`window.error: ${e.message}`));
dom.window.addEventListener('unhandledrejection', (e) => errors.push(`rejection: ${e?.reason?.message || e?.reason}`));
const say = (m) => process.stdout.write(m + '\n');
console.error = (...a) => {
  const msg = a.map(String).join(' ');
  if (!BENIGN.test(msg)) errors.push(msg.slice(0, 600));
};

let failed = false;
try {
  const React = (await import('react')).default;
  const { act } = React;
  const { createRoot } = await import('react-dom/client');
  const { BrowserRouter } = await import('react-router-dom');
  const { LibraryProvider } = await import('../src/context/LibraryContext.jsx');
  const App = (await import('../src/App.jsx')).default;

  const root = createRoot(document.getElementById('root'));
  await act(async () => {
    root.render(
      React.createElement(LibraryProvider, null,
        React.createElement(BrowserRouter, null, React.createElement(App)))
    );
  });
  await act(async () => { await new Promise((r) => setTimeout(r, 3500)); }); // effets réseau

  const html = document.getElementById('root').innerHTML;
  const cards = (html.match(/media-card|ch-card/g) || []).length;
  const bad = errors.filter((e) => !BENIGN.test(e));
  const empty = html.length < 1500;
  failed = bad.length > 0 || empty;
  say(`${failed ? '✗' : '✓'} ${route.padEnd(12)} ${String(html.length).padStart(7)} octets` +
    ` · ${cards} cartes · ${bad.length ? bad.length + ' erreur(s)' : 'aucune erreur'}`
  );
  bad.slice(0, 4).forEach((e) => say('      ' + e.replace(/\s+/g, ' ').slice(0, 400)));
} catch (e) {
  failed = true;
  say(`✗ ${route} EXCEPTION : ${e?.message || e}`);
  String(e?.stack || '').split('\n').slice(1, 4).forEach((l) => say('      ' + l.trim()));
}
process.exit(failed ? 1 : 0);
