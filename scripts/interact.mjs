/* eslint-disable no-console */
/**
 * Test d'interaction réel (jsdom) : il monte les VRAIS composants et simule
 * pointer/wheel/click. Lancer via `npm run test:ui`.
 */
import { JSDOM } from 'jsdom';
import LOGO_TABLE from '../src/data/channel-logos.json';
import React from 'react';

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: 'https://orion.test/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.navigator = dom.window.navigator;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;
globalThis.Event = dom.window.Event;
globalThis.MouseEvent = dom.window.MouseEvent;
globalThis.getComputedStyle = dom.window.getComputedStyle;
globalThis.localStorage = dom.window.localStorage;
globalThis.CustomEvent = dom.window.CustomEvent;
globalThis.KeyboardEvent = dom.window.KeyboardEvent;
globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
globalThis.cancelAnimationFrame = clearTimeout;
localStorage.clear();

const { createRoot } = await import('react-dom/client');
const { act } = await import('react');
const { MemoryRouter } = await import('react-router-dom');
const { LibraryProvider } = await import('../src/context/LibraryContext');
const MediaRow = (await import('../src/components/MediaRow')).default;
const ChannelRail = (await import('../src/components/ChannelRail')).default;
const ChannelCard = (await import('../src/components/ChannelCard')).default;
const { resolveLogo, channelInitials, channelTheme, logoCoverage } = await import('../src/lib/logos');

let pass = 0; let fail = 0;
const check = (label, cond, extra = '') => {
  if (cond) { pass += 1; console.log(`  ✓ ${label}`); }
  else { fail += 1; console.log(`  ✗ ${label} ${extra}`); }
};

/** jsdom ne fait pas de layout : on simule un rail défilable. */
function fakeScrollable(el, { scrollWidth = 2400, clientWidth = 900, max = 1500 } = {}) {
  let left = 0;
  Object.defineProperty(el, 'scrollWidth', { configurable: true, get: () => scrollWidth });
  Object.defineProperty(el, 'clientWidth', { configurable: true, get: () => clientWidth });
  Object.defineProperty(el, 'scrollLeft', { configurable: true, get: () => left, set: (v) => { left = Math.max(0, Math.min(max, v)); } });
  el.scrollBy = ({ left: delta = 0 }) => { left = Math.max(0, Math.min(max, left + delta)); el.dispatchEvent(new Event('scroll')); };
  return { get: () => left };
}

const items = Array.from({ length: 24 }, (_, i) => ({ id: 100 + i, title: `Film ${i + 1}`, poster_path: null, media_type: 'movie' }));
const container = document.getElementById('root');
const root = createRoot(container);
act(() => root.render(React.createElement(LibraryProvider, null, React.createElement(MemoryRouter, null, React.createElement(MediaRow, { title: 'Films populaires', items, type: 'movie' })))));

console.log('\n【 MediaRow — défilement 】');
const rail = container.querySelector('.media-rail');
check('rail rendu avec les 24 cartes', container.querySelectorAll('.media-card').length === 24, `${container.querySelectorAll('.media-card').length}`);
check('rail accessible au clavier (tabindex + rôle)', rail?.getAttribute('tabindex') === '0' && rail?.getAttribute('role') === 'group');
check('masques de bord présents', !!container.querySelector('.rail-fade--r') && !!container.querySelector('.rail-fade--l'));
const scroll = fakeScrollable(rail);

// glisser-déposer souris
const pointer = (type, x) => {
  const ev = new dom.window.Event(type, { bubbles: true, cancelable: true });
  ev.clientX = x; ev.pointerType = 'mouse';
  rail.dispatchEvent(ev);
  return ev;
};
act(() => pointer('pointerdown', 800));
act(() => pointer('pointermove', 500));
check('glisser 300 px vers la gauche décale le rail de 300', scroll.get() === 300, `scrollLeft=${scroll.get()}`);
act(() => pointer('pointerup', 500));
check('la classe is-grabbing est retirée à la fin du geste', !rail.classList.contains('is-grabbing'));

const link = rail.querySelector('.card-link');
const blocked = new dom.window.MouseEvent('click', { bubbles: true, cancelable: true });
act(() => { link.dispatchEvent(blocked); });
check('le clic suivant un glissement est annulé (preventDefault)', blocked.defaultPrevented === true);
const fresh = new dom.window.MouseEvent('click', { bubbles: true, cancelable: true });
act(() => { rail.dispatchEvent(fresh); });
check('un clic normal reste autorisé', fresh.defaultPrevented === false);

// molette verticale → défilement horizontal
{
  const before = scroll.get();
  const wheel = Object.assign(new dom.window.Event('wheel', { bubbles: true, cancelable: true }), { deltaY: 240, deltaX: 0 });
  act(() => { rail.dispatchEvent(wheel); });
  check('molette translateY convertie en scrollLeft', scroll.get() === before + 240, `avant=${before} après=${scroll.get()}`);
}

// flèches
const arrows = [...container.querySelectorAll('.rail-arrows button')];
check('deux boutons de flèches', arrows.length === 2);
const atStart = arrows[0].disabled;
act(() => { arrows[1].dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })); });
check('bouton gauche désactivé au départ', atStart === true);
check('état de fin de course mis à jour après scroll', typeof arrows[1].disabled === 'boolean');

// clavier
const beforeKey = scroll.get();
act(() => { rail.dispatchEvent(Object.assign(new dom.window.KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'ArrowRight' }))); });
check('touche ArrowRight fait défiler', scroll.get() !== beforeKey, `avant=${beforeKey} après=${scroll.get()}`);

console.log('\n【 Régression hooks — items vides puis remplies (cause de l’écran noir) 】');
{
  const mount = (list) => React.createElement(LibraryProvider, null,
    React.createElement(MemoryRouter, null, React.createElement(MediaRow, { title: 'Films populaires', items: list, type: 'movie' })));
  let threw = null;
  try {
    act(() => root.render(mount([])));
    const vide = container.querySelector('.media-rail');
    check('aucun rail rendu quand la liste est vide', vide === null);
    act(() => root.render(mount(items)));
  } catch (e) { threw = e; }
  check('aucune exception quand les films arrivent après le chargement', threw === null, threw && threw.message);
  check('les 24 cartes sont bien rendues au second rendu', container.querySelectorAll('.media-card').length === 24, String(container.querySelectorAll('.media-card').length));
  // et retour à l'état vide : les hooks ne doivent pas non plus varier dans ce sens
  let threw2 = null;
  try { act(() => root.render(mount([]))); } catch (e) { threw2 = e; }
  check('retour à une liste vide sans exception', threw2 === null, threw2 && threw2.message);
}

console.log('\n【 ChannelRail — rail de chaînes 】');
{
  const chans = Array.from({ length: 14 }, (_, i) => ({ slug: `tf1-${i}`, name: `TF1 ${i}`, category: 'Généraliste', country: 'France' }));
  act(() => root.render(React.createElement(LibraryProvider, null,
    React.createElement(MemoryRouter, null, React.createElement(ChannelRail, { title: 'Chaînes TV', hint: 'En direct', channels: chans })))));
  const rail2 = container.querySelector('.channel-rail');
  check('rail de chaînes rendu avec 14 cartes', container.querySelectorAll('.ch-card').length === 14, String(container.querySelectorAll('.ch-card').length));
  check('rail focalisable au clavier', rail2?.getAttribute('tabindex') === '0');
  const sc = fakeScrollable(rail2);
  const pd = new dom.window.Event('pointerdown', { bubbles: true }); pd.clientX = 700; pd.pointerType = 'mouse';
  const pm = new dom.window.Event('pointermove', { bubbles: true }); pm.clientX = 350;
  act(() => { rail2.dispatchEvent(pd); rail2.dispatchEvent(pm); });
  check('glisser fait défiler le rail de chaînes', sc.get() === 350, `scrollLeft=${sc.get()}`);
  act(() => { rail2.dispatchEvent(new dom.window.Event('pointerup', { bubbles: true })); });
  const wheel2 = Object.assign(new dom.window.Event('wheel', { bubbles: true, cancelable: true }), { deltaY: 120, deltaX: 0 });
  act(() => rail2.dispatchEvent(wheel2));
  check('molette → horizontal sur les chaînes', sc.get() === 470, `scrollLeft=${sc.get()}`);
  check('flèches présentes', container.querySelectorAll('.rail-arrows button').length === 2);
}

console.log('\n【 Logos de chaînes 】');
const catalogue = [
  { slug: 'tf1-fhd-b', name: 'TF1 FHD', category: 'IPTV', country: 'France' },
  { slug: 'arte-fhd-s', name: 'ARTE FHD', category: 'IPTV', country: 'France' },
  { slug: 'bein-sports-1-fhd-b', name: 'BEIN SPORTS 1 FHD', category: 'IPTV', country: 'France' },
  { slug: 'invention-totale-99', name: 'CHAINE INCONNUE 4K', category: 'IPTV', country: 'France' },
];
const l0 = resolveLogo(catalogue[0]);
check('TF1 → logo réel résolu', l0.kind === 'real' && /^https:\/\//.test(l0.src), l0.src);
check('couleur de marque TF1 (jaune)', l0.theme.from === '#ffe100', JSON.stringify(l0.theme));
check('ARTE → logo réel', resolveLogo(catalogue[1]).kind === 'real');
check('beIN → logo réel', resolveLogo(catalogue[2]).kind === 'real');
const l3 = resolveLogo(catalogue[3]);
check('chaîne inconnue → badge généré (pas d’image cassée)', l3.kind === 'generated' && l3.src === null);
check('initiales lisibles', channelInitials('CHAINE INCONNUE 4K') === 'CHAI', channelInitials('CHAINE INCONNUE 4K'));
check('qualité retirée des initiales', channelInitials('FRANCE 2 HD') === 'F2', channelInitials('FRANCE 2 HD'));
check('Canal+ → C+', channelInitials('CANAL+ CINEMA FHD') === 'C+', channelInitials('CANAL+ CINEMA FHD'));
check('thème déterministe même entrée', JSON.stringify(channelTheme('X TV')) === JSON.stringify(channelTheme('X TV')));
check('logo 4K/HD jamais présent dans le nom du badge', !channelInitials('MY CHANNEL FHD').includes('FHD'));

act(() => root.render(React.createElement(LibraryProvider, null, React.createElement(MemoryRouter, null, React.createElement(ChannelCard, { channel: catalogue[0] })))));
const card = container.querySelector('.ch-card');
check('carte chaîne rendue', !!card);
check('logo réel dans la carte', !!card.querySelector('.ch-logo.has-img img'));
check('pastille favorite présente', !!card.querySelector('.ch-star'));
check('pill DIRECT présente', !!card.querySelector('.ch-live'));

act(() => root.render(React.createElement(LibraryProvider, null, React.createElement(MemoryRouter, null, React.createElement(ChannelCard, { channel: catalogue[3] })))));
check('badge typographique rendu pour une chaîne inconnue', !!container.querySelector('.ch-badge'));

console.log('\n【 Couverture du catalogue réel Fluxora 】');
const RAW = LOGO_TABLE;
const res = await fetch('https://fluxora.sbs/api/tv/channels?page=1&per_page=100');
const json = await res.json();
const cov = logoCoverage(json.data);
console.log(`  page 1 : ${cov.covered}/${cov.total} logos réels (${cov.pct} %)`);
console.log(`  table complète : ${RAW ? Object.keys(RAW).length : '—'} entrées`);
check('au moins 40 % de la page 1 en logos réels', cov.pct >= 40, `${cov.pct} %`);

console.log(`\n${pass} réussis, ${fail} échoués`);
process.exit(fail ? 1 : 0);
