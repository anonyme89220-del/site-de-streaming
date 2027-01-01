/* eslint-disable no-console */
/**
 * Vérification en conditions réelles : télécharge le bundle de PRODUCTION
 * publié sur GitHub Pages, l'exécute dans jsdom avec le VRAI réseau (TMDB +
 * Fluxora) et vérifie que l'écran se remplit. Aucun mock, aucune simplification.
 *
 *   node scripts/live-bundle.mjs [url]      (défaut : le site publié)
 */
import { JSDOM } from 'jsdom';
import { writeFileSync } from 'node:fs';

const ROOT = process.argv[2] || 'https://anonyme89220-del.github.io/site-de-streaming/';
const ROUTE = process.argv[3] || '';            // ex. « tv », « tv/watch/tf1-fhd-b »
const SITE = ROUTE ? `${ROOT}${ROUTE}?orion_path=/${ROUTE}` : ROOT;

const html = await (await fetch(ROOT, { headers: { 'Cache-Control': 'no-cache' } })).text();
const jsPath = (html.match(/assets\/index-[A-Za-z0-9_-]+\.js/) || [])[0];
if (!jsPath) { console.error('Bundle introuvable dans la page publiée.'); process.exit(1); }
const bundleUrl = new URL(jsPath, ROOT).href;
console.log('Page publiée  :', ROOT, ROUTE ? `· route /${ROUTE}` : '');
console.log('Bundle testé  :', bundleUrl);

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  url: SITE, pretendToBeVisual: true, runScripts: 'outside-only',
});
const { window } = dom;
globalThis.window = window;
globalThis.document = window.document;
globalThis.navigator = window.navigator;
globalThis.location = window.location;
globalThis.history = window.history;
globalThis.HTMLElement = window.HTMLElement;
globalThis.Element = window.Element;
globalThis.Node = window.Node;
globalThis.Event = window.Event;
globalThis.MouseEvent = window.MouseEvent;
globalThis.CustomEvent = window.CustomEvent;
globalThis.KeyboardEvent = window.KeyboardEvent;
globalThis.getComputedStyle = window.getComputedStyle;
globalThis.localStorage = window.localStorage;
globalThis.sessionStorage = window.sessionStorage;
globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 16);
globalThis.cancelAnimationFrame = clearTimeout;
window.scrollTo = () => {};
window.matchMedia = window.matchMedia || (() => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
globalThis.matchMedia = window.matchMedia;
class NoopObserver { observe() {} unobserve() {} disconnect() {} }
globalThis.MutationObserver = window.MutationObserver;
globalThis.IntersectionObserver = NoopObserver;
globalThis.ResizeObserver = NoopObserver;
globalThis.DOMRect = window.DOMRect || class { static fromRect() { return {}; } };
window.IntersectionObserver = NoopObserver;
window.ResizeObserver = NoopObserver;

// Le site exige un profil actif (écran « Qui regarde ? »). Sans amorce, toutes
// les routes retomberaient sur cet écran : on simule un profil déjà choisi,
// comme le trouverait un visiteur revenu. ORION_NO_PROFILE=1 pour tester la porte.
const SEEDED = JSON.stringify({
  profiles: [{ id: '00000000-0000-4000-8000-0000000000aa', name: 'Test', avatar: '43d08900-594c-11ed-b8c4-0ed5d266c077', kid: false }],
  current: process.env.ORION_NO_PROFILE ? null : '00000000-0000-4000-8000-0000000000aa',
});
window.localStorage.setItem('orion.profiles.v1', SEEDED);
// Par défaut on sonde le site « déjà ouvert » : sinon l'intro jouerait puis
// renverrait vers /profils pendant la mesure. ORION_FIRST_VISIT=1 teste le parcours
// complet demandé : intro animée → choix du profil.
if (!process.env.ORION_FIRST_VISIT) {
  window.sessionStorage.setItem('orion.splash.seen', '1');
  window.sessionStorage.setItem('orion.gate.seen', '1');
}

const errors = [];
window.addEventListener('error', (e) => errors.push(String(e.message || e.error)));
window.addEventListener('unhandledrejection', (e) => errors.push(String(e.reason)));

const code = await (await fetch(bundleUrl)).text();
writeFileSync('/tmp/live-bundle.mjs', code);
await import('/tmp/live-bundle.mjs');

// laisse le vrai réseau répondre (TMDB ~1 s, Fluxora 10 pages ~2 s) et React rendre
let cards = 0; let tiles = 0; let len = 0;
for (let i = 0; i < 40; i += 1) {
  await new Promise((r) => setTimeout(r, 500));
  cards = window.document.querySelectorAll('.media-card').length;
  tiles = window.document.querySelectorAll('.ch-card').length;
  len = window.document.body.innerHTML.length;
  if (cards > 20 && tiles > 0) break;
}

const title = window.document.querySelector('.hero-title')?.textContent || '';
const rows = [...window.document.querySelectorAll('.section-title')].map((h) => h.textContent);
const logos = window.document.querySelectorAll('.ch-logo.has-img img').length;
const badges = window.document.querySelectorAll('.ch-badge').length;
const crash = !!window.document.querySelector('.crash-screen');
const iframe = window.document.querySelector('iframe');
const watchTitle = window.document.querySelector('.watch-title')?.textContent || '';

console.log('\n--- résultat dans le navigateur simulé ---');
console.log('taille du DOM       :', len, 'octets');
console.log('titre à la une      :', title || '(aucun)');
const une = [...window.document.querySelectorAll('.hero-tab')].map((b) => b.textContent.trim());
console.log('puces de la une     :', une.join(' · ') || '(aucune)');
console.log('cartographies       :', cards, 'cartes ·', window.document.querySelectorAll('.media-rail').length, 'rails');
console.log('rangées             :', rows.join(' | ') || '(aucune)');
console.log('chaînes TV          :', tiles, 'tuiles ·', logos, 'logos réels ·', badges, 'badges');
if (ROUTE.startsWith('tv/watch')) {
  console.log('chaîne en lecture   :', watchTitle || '(aucun titre)');
  console.log('lecteur iframe      :', iframe ? (iframe.getAttribute('src') || '').slice(0, 78) : 'ABSENT');
  console.log('pastilles de zapping:', window.document.querySelectorAll('.ch-chip').length);
}
const gate = !!window.document.querySelector('.pf-page');
const avatars = [...window.document.querySelectorAll('.pf-avatar img, .pfm-avatar')].map((i) => i.getAttribute('src'));
console.log('URL après restaur.    :', window.location.pathname + (window.location.search || ''));
const nav = [...window.document.querySelectorAll('.pill')].map((a) => a.getAttribute('href'));
console.log('bulles de navigation  :', nav.slice(0, 4).join(' ') || '(aucune)');
const dock = [...window.document.querySelectorAll('.dock-item')].map((a) => a.getAttribute('href'));
console.log('dock du bas           :', dock.join(' ') || '(aucun)');
console.log('écrans d’extraits     :', window.document.querySelectorAll('.clip-slide').length,
  '· iframes montées :', window.document.querySelectorAll('.clip-player iframe').length);
console.log('écran « Qui regarde ? » :', gate ? 'OUI' : 'non');
if (gate) console.log('pastille de création    :', window.document.querySelectorAll('.pf-card-add').length);
if (avatars.length) console.log('avatars Netflix servis  :', avatars[0], `(${avatars.length} <img>)`);
const plats = [...window.document.querySelectorAll('.plat-card')];
console.log('plateformes         :', plats.length, 'tuiles ·', plats.map((c) => c.querySelector('.plat-name')?.textContent).slice(0, 4).join(', '), plats.length > 4 ? '…' : '');
console.log('logos de marque     :', plats.map((c) => c.querySelector('.plat-img')?.getAttribute('src')).slice(0, 2).join(' · ') || '(aucun)');
console.log('champ de recherche  :', window.document.querySelector('.search-field-input') ? 'présent sur la page' : 'absent de cette page (normal hors /recherche)');
console.log('intro animée        :', window.document.querySelector('.splash') ? "à l'écran" : 'déjà passée');
console.log('écran d’erreur      :', crash ? 'OUI' : 'non');
if (errors.length) console.log('erreurs JS          :', errors.slice(0, 3));

// critère selon la route : le catalogue affiche des cartes, la TV des tuiles,
// la lecture TV une iframe + un titre. « tiles > 0 » sur toutes les routes était
// faux pour /films et /series, qui n'ont aucune tuile de chaîne.
const ok = process.env.ORION_NO_PROFILE
  ? gate && window.document.querySelectorAll('.pf-card-add').length === 1 && !crash && errors.length === 0
  : ROUTE.startsWith('tv/watch')
  ? len > 8000 && !!iframe && !!watchTitle && !crash && errors.length === 0
  : ROUTE === 'tv'
    ? len > 8000 && tiles > 0 && !crash && errors.length === 0
    : ROUTE === 'extraits'
      ? window.document.querySelectorAll('.clip-slide').length >= 5 && !crash && errors.length === 0
      : ROUTE === 'recherche'
        ? !!window.document.querySelector('.search-field-input') && !crash && errors.length === 0
        : ROUTE.startsWith('plateforme')
          ? cards >= 10 && window.document.querySelectorAll('.plat-card').length >= 13 && !crash && errors.length === 0
          : ROUTE
            ? len > 8000 && (cards > 0 || tiles > 0) && !crash && errors.length === 0
            : len > 20000 && cards > 20 && tiles > 0 && !crash && errors.length === 0;
// « à la une » : les cinq titres demandés doivent ouvrir le carrousel
if (!ROUTE && nav.length && !nav.every((h) => h.startsWith('/site-de-streaming/'))) {
  console.log('⚠ liens de navigation sans préfixe /site-de-streaming/');
}
if (!ROUTE && !process.env.ORION_NO_PROFILE) {
  const wanted = ['La Cage', 'Harry Potter', 'Dune', 'Avengers', 'Spider-Man'];
  const head = une.slice(0, 5).join(' | ');
  const miss = wanted.filter((w) => !head.includes(w));
  console.log(miss.length ? `⚠ titres attendus absents de la une : ${miss.join(', ')}` : '✓ la une = La Cage · Harry Potter · Dune · Avengers · Spider-Man');
  if (miss.length) ok = false;
}
console.log(`\n${ok ? '✅ Le site en ligne s’affiche correctement' : '❌ Le site en ligne ne s’affiche pas'}`);
process.exit(ok ? 0 : 1);
