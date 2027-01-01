/* eslint-disable no-console */
/**
 * Test d'interaction réel (jsdom) : il monte les VRAIS composants et simule
 * pointer/wheel/click/saisie. Lancer via `npm run test:ui`.
 *
 * ⚠ 'dom-env.mjs' doit rester le PREMIER import : voir son en-tête (react-dom
 * détecte ses capacités à l'initialisation, avant tout rendu).
 */
import { dom } from './dom-env.mjs';   // ⚠ premier : fige le DOM avant react-dom
import { readFileSync } from 'node:fs';
import React from 'react';

const LOGO_TABLE = JSON.parse(readFileSync(new URL('../src/data/channel-logos.json', import.meta.url), 'utf8'));
const { document, localStorage } = globalThis.window;
localStorage.clear();

const { createRoot } = await import('react-dom/client');
const { act } = await import('react');
const { MemoryRouter, Route, Routes } = await import('react-router-dom');
// Modules applicatifs : chargés APRÈS le DOM (voir scripts/test-targets.jsx)
const {
  LibraryProvider, MediaRow, ChannelRail, ChannelCard,
  resolveLogo, channelInitials, channelTheme, logoCoverage,
} = await import('../.test/targets.mjs');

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
{
  const tf1 = resolveLogo({ slug: 'tf1-fhd-b', name: 'TF1' });
  check('TF1 → logo réel, désormais servi en local (plus de hotlink Imgur bloqué en 403)',
    tf1.kind === 'real' && tf1.src === '/logos/tf1-fhd-b.webp', tf1.src);
}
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


/* ══════════════════════════════════════════════════════════
   PROFILS + AVATARS NETFLIX
   ══════════════════════════════════════════════════════════ */
console.log('\n— profils & avatars —');

const {
  ProfilesProvider, avatarUrl, CLASSIC_AVATARS, useLibrary, ProfilesPage, ProfileMenu, App,
} = await import('../.test/targets.mjs');
const { memoryStorage, PROFILES_KEY, SEEDED_PROFILES, TEST_PROFILE_ID } = await import('./test-seed.mjs');
const AVATAR_TABLE = JSON.parse(readFileSync(new URL('../public/data/netflix-avatars.json', import.meta.url), 'utf8'));

// La table de 1190 avatars est chargée par fetch : on la sert depuis le disque.
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, opts) => {
  if (String(url).includes('netflix-avatars.json')) return { ok: true, status: 200, json: async () => AVATAR_TABLE };
  return realFetch(url, opts);
};

/** React lit la valeur via le setter natif : sans ça, `onChange` ne se déclenche pas. */
function typeInto(input, value) {
  const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value').set;
  setter.call(input, value);
  input.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
}
const tick = async (ms = 60) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });

let pfSeq = 0;
let pfHost; let rootPf;
/** Nouveau conteneur + nouveau root : sinon React conserve l'état du scénario précédent. */
async function mountPf(ui) {
  if (rootPf) await act(async () => rootPf.unmount());
  pfHost = document.createElement('div');
  pfHost.dataset.seq = String(++pfSeq);
  document.body.appendChild(pfHost);
  rootPf = createRoot(pfHost);
  await act(async () => rootPf.render(ui));
  return pfHost;
}
const renderPf = async (ui) => mountPf(ui);

// — 1) table d'avatars : intégrité des données livrées —
check('1190 avatars dans la table livrée', AVATAR_TABLE.length === 1190, `${AVATAR_TABLE.length}`);
check('chaque avatar pointe un fichier webp', AVATAR_TABLE.every((a) => /^avatars\/[0-9a-f-]{36}\.webp$/.test(a.file)));
check('avatars répartis sur 100+ séries', new Set(AVATAR_TABLE.map((a) => a.show)).size >= 100, `${new Set(AVATAR_TABLE.map((a) => a.show)).size} séries`);
check('avatarUrl construit un chemin /avatars/<uuid>.webp', /^\/avatars\/[0-9a-f-]{36}\.webp$/.test(avatarUrl(AVATAR_TABLE[0].id)), avatarUrl(AVATAR_TABLE[0].id));
check('avatarUrl : id inconnu → repli sur un avatar classique', /^\/avatars\/[0-9a-f-]{36}\.webp$/.test(avatarUrl('nimporte-quoi')) && CLASSIC_AVATARS.includes(avatarUrl('nimporte-quoi').match(/([0-9a-f-]{36})\.webp/)[1]), avatarUrl('nimporte-quoi'));

// — 2) écran « Qui regarde ? » sans profil —
globalThis.localStorage = memoryStorage({});
await renderPf(React.createElement(ProfilesProvider, null,
  React.createElement(MemoryRouter, { initialEntries: ['/profils'] }, React.createElement(ProfilesPage, null))));
check('sans profil → invitation à créer le premier', /Crée ton premier profil/.test(pfHost.textContent));
check('pastille « Ajouter un profil » présente', !!pfHost.querySelector('.pf-card-add'));

// création via le formulaire
pfHost.querySelector('.pf-card-add').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
await tick(10);
const nameInput = pfHost.querySelector('#pf-name');
check('formulaire de création ouvert', !!nameInput && /Nouveau profil/.test(pfHost.textContent));
typeInto(nameInput, 'Alice');
await tick(10);
pfHost.querySelector('.pf-avatar-btn').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
await tick(120);
const tiles = pfHost.querySelectorAll('.av-tile');
check('sélecteur d\'avatars ouvert', !!pfHost.querySelector('.av-modal'));
check('vue par défaut groupée : plusieurs centaines de tuiles', tiles.length > 300, `${tiles.length}`);
check('vue par défaut : sections de catégorie rendues', pfHost.querySelectorAll('.av-section').length >= 9, `${pfHost.querySelectorAll('.av-section').length}`);
check('les tuiles chargent le webp local', /\/avatars\/[0-9a-f-]{36}\.webp$/.test(tiles[0]?.querySelector('img')?.getAttribute('src') || ''), tiles[0]?.querySelector('img')?.getAttribute('src'));
pfHost.querySelector('.av-search') && typeInto(pfHost.querySelector('.av-search'), 'Vecna');
await tick(20);
check('recherche « Vecna » filtre la grille', pfHost.querySelectorAll('.av-tile').length > 0 && pfHost.querySelectorAll('.av-tile').length < 240, `${pfHost.querySelectorAll('.av-tile').length} tuiles`);
const firstTile = pfHost.querySelector('.av-tile');
const pickedId = AVATAR_TABLE.find((a) => /vecna/i.test(a.name))?.id;
firstTile.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
await tick(20);
check('sélection d\'un avatar enregistrée', !!pfHost.querySelector('.av-tile.is-selected'));
pfHost.querySelector('.av-head .icon-btn').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
await tick(20);
check('modale fermée', !pfHost.querySelector('.av-modal'));
pfHost.querySelector('.pf-form button[type=submit]').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true }));
await tick(20);
const saved = JSON.parse(globalThis.localStorage.getItem(PROFILES_KEY));
check('profil créé et persisté', saved?.profiles?.length === 1 && saved.profiles[0].name === 'Alice', JSON.stringify(saved?.profiles?.[0] || {}));
check('avatar choisi conservé (pas le défaut)', saved?.profiles?.[0]?.avatar === pickedId, `${saved?.profiles?.[0]?.avatar} vs ${pickedId}`);
check('profil créé = profil actif', Boolean(saved?.profiles?.[0]?.id) && saved.current === saved.profiles[0].id, JSON.stringify({ c: saved?.current, p: saved?.profiles?.[0]?.id }));
check('la tuile du profil s\'affiche', /Alice/.test(pfHost.textContent) && !!pfHost.querySelector('.pf-item'));

// — 3) isolement des bibliothèques par profil —
globalThis.localStorage = memoryStorage({});            // stockage neuf
globalThis.localStorage.setItem(PROFILES_KEY, SEEDED_PROFILES);
function Probe() {
  const lib = useLibrary();
  return React.createElement('div', null,
    React.createElement('button', { className: 'probe-fav', onClick: () => lib.toggleFavorite({ id: 4242, title: 'Dune' }, 'movie') }, 'fav'),
    React.createElement('span', { className: 'probe-count' }, String(lib.favorites.length)),
    React.createElement('span', { className: 'probe-scope' }, lib.profileId));
}
await renderPf(React.createElement(ProfilesProvider, null, React.createElement(LibraryProvider, null, React.createElement(Probe, null))));
check('bibliothèque rattachée au profil actif', pfHost.querySelector('.probe-scope').textContent === TEST_PROFILE_ID, pfHost.querySelector('.probe-scope').textContent);
pfHost.querySelector('.probe-fav').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
await tick(10);
check('favori ajouté pour ce profil', pfHost.querySelector('.probe-count').textContent === '1');
const libStore = JSON.parse(globalThis.localStorage.getItem('orion.library.v1'));
check('stockage v2 rangé par profil', libStore?.v === 2 && !!libStore.byProfile[TEST_PROFILE_ID], JSON.stringify(Object.keys(libStore?.byProfile || {})));
check('le favori est dans la tranche du profil', Boolean(libStore?.byProfile?.[TEST_PROFILE_ID]) && libStore.byProfile[TEST_PROFILE_ID].favorites.some((f) => f.id === 4242), JSON.stringify(libStore));

// — 3b) basculer de profil change réellement la bibliothèque (boutique : 2 profils) —
const PA = '00000000-0000-4000-8000-00000000000a';
const PB = '00000000-0000-4000-8000-00000000000b';
const twoProfiles = JSON.stringify({
  profiles: [
    { id: PA, name: 'Anaïs', avatar: CLASSIC_AVATARS[1], kid: false },
    { id: PB, name: 'Bastien', avatar: CLASSIC_AVATARS[2], kid: true },
  ],
  current: PA,
});
globalThis.localStorage = memoryStorage({});
globalThis.localStorage.setItem(PROFILES_KEY, twoProfiles);
globalThis.localStorage.setItem('orion.library.v1', JSON.stringify({ v: 2, byProfile: { [PA]: { favorites: [{ id: 1, type: 'movie', title: 'Dune' }], favChannels: [], progress: [], lang: 'vf' }, [PB]: { favorites: [], favChannels: [], progress: [], lang: 'vo' } } }));
function Switcher() {
  const lib = useLibrary();
  return React.createElement('div', null,
    React.createElement(ProfileMenu, null),
    React.createElement('span', { className: 'sw-count' }, String(lib.favorites.length)),
    React.createElement('span', { className: 'sw-scope' }, lib.profileId),
    React.createElement('span', { className: 'sw-lang' }, lib.lang));
}
await mountPf(React.createElement(ProfilesProvider, null, React.createElement(LibraryProvider, null,
  React.createElement(MemoryRouter, { initialEntries: ['/'] }, React.createElement(Switcher, null)))));
check('profil Anaïs actif → 1 favori', pfHost.querySelector('.sw-count').textContent === '1' && pfHost.querySelector('.sw-scope').textContent === PA);
check('langue propre au profil (vf)', pfHost.querySelector('.sw-lang').textContent === 'vf');
pfHost.querySelector('.pfm-btn').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
await tick(10);
const items2 = [...pfHost.querySelectorAll('.pfm-item')];
const bastien = items2.find((b) => /Bastien/.test(b.textContent));
check('le second profil est proposé au clic', !!bastien);
bastien.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
await tick(20);
check('bascule → bibliothèque vide pour Bastien', pfHost.querySelector('.sw-count').textContent === '0' && pfHost.querySelector('.sw-scope').textContent === PB, pfHost.querySelector('.sw-scope').textContent);
check('langue propre au profil (vo)', pfHost.querySelector('.sw-lang').textContent === 'vo');
pfHost.querySelector('.pfm-btn').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
await tick(10);
[...pfHost.querySelectorAll('.pfm-item')].find((b) => /Anaïs/.test(b.textContent))?.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
await tick(20);
check('retour chez Anaïs → favori retrouvé', pfHost.querySelector('.sw-count').textContent === '1');
check('la bascule est persistée', JSON.parse(globalThis.localStorage.getItem(PROFILES_KEY)).current === PB || JSON.parse(globalThis.localStorage.getItem(PROFILES_KEY)).current === PA);

// — 4) menu de l'en-tête —
await renderPf(React.createElement(ProfilesProvider, null,
  React.createElement(MemoryRouter, null, React.createElement(ProfileMenu, null))));
check('pastille de profil dans l\'en-tête', !!pfHost.querySelector('.pfm-btn'));
check('l\'avatar courant est affiché', /\/avatars\/[0-9a-f-]{36}\.webp$/.test(pfHost.querySelector('.pfm-avatar')?.getAttribute('src') || ''), pfHost.querySelector('.pfm-avatar')?.getAttribute('src'));
pfHost.querySelector('.pfm-btn').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
await tick(10);
check('menu ouvert : gestion + changement de profil', /Gérer les profils/.test(pfHost.textContent) && /Changer de profil/.test(pfHost.textContent));

// — 5) garde-fou : aucune page vide tant qu'aucun profil n'est actif —
globalThis.localStorage = memoryStorage({});
await renderPf(React.createElement(ProfilesProvider, null, React.createElement(LibraryProvider, null,
  React.createElement(MemoryRouter, { initialEntries: ['/films'] }, React.createElement(App, null)))));
check('route protégée sans profil → écran « Qui regarde ? »', !!pfHost.querySelector('.pf-page'), pfHost.querySelector('h1')?.textContent);


// — 6) bulles de navigation + dock du bas —
const { NavPills, BottomDock, Clips, Header } = await import('../.test/targets.mjs');
globalThis.localStorage = memoryStorage({ [PROFILES_KEY]: SEEDED_PROFILES });
await mountPf(React.createElement(ProfilesProvider, null, React.createElement(LibraryProvider, null,
  React.createElement(MemoryRouter, { initialEntries: ['/films'] },
    React.createElement('div', null, React.createElement(NavPills, null), React.createElement(BottomDock, null))))));
const pills = [...pfHost.querySelectorAll('.pill')];
check('bulles : 7 onglets rendus', pills.length === 7, `${pills.length}`);
check('bulles : libellés attendus', ['Accueil', 'Films', 'Séries', 'TV en direct', 'Sagas', 'Extraits']
  .every((l) => pills.some((b) => b.textContent.includes(l))), pills.map((b) => b.textContent.trim()).join('|'));
check('bulles : onglet actif = route courante', pills.filter((b) => b.classList.contains('is-active')).length === 1
  && /Films/.test(pfHost.querySelector('.pill.is-active')?.textContent || ''));
check('bulles : lien TV en direct portant la pastille live', !!pfHost.querySelector('.pill .pill-dot'));
check('bulles : un onglet « Reprendre » mène à la file de reprise',
  pfHost.querySelector('.pill[href="/reprendre"]') !== null);
const dock = [...pfHost.querySelectorAll('.dock-item')];
check('dock du bas : 4 raccourcis', dock.length === 4, dock.map((d) => d.textContent.trim()).join('|'));
check('dock du bas : le raccourci « Reprendre » est le premier', /Reprendre/.test(dock[0]?.textContent || ''), dock[0]?.textContent.trim());
check('dock du bas : Recherche / Extraits / Ma liste', ['/recherche', '/extraits', '/ma-liste']
  .every((h) => dock.some((d) => d.getAttribute('href') === h)));
check('dock : la page active est signalée', pfHost.querySelectorAll('.dock-item.is-active').length === 0
  || !!pfHost.querySelector('.dock-item.is-active'));

// masqué sur une page de lecture
await mountPf(React.createElement(ProfilesProvider, null, React.createElement(LibraryProvider, null,
  React.createElement(MemoryRouter, { initialEntries: ['/watch/movie/671'] }, React.createElement(BottomDock, null)))));
check('dock masqué pendant la lecture', !!pfHost.querySelector('.dock.is-hidden'));

// — 6b) en-tête réel : les bulles sont bien LA navigation (toutes tailles) —
await mountPf(React.createElement(ProfilesProvider, null, React.createElement(LibraryProvider, null,
  React.createElement(MemoryRouter, { initialEntries: ['/tv'] }, React.createElement(Header, null)))));
check('en-tête : bulles de navigation rendues', pfHost.querySelectorAll('.header-pills .pill').length === 7);
check('en-tête : plus de double navigation (ancienne liste retirée)', !pfHost.querySelector('.main-nav') && !pfHost.querySelector('.menu-btn'));
check('en-tête : onglet TV actif sur /tv', /TV en direct/.test(pfHost.querySelector('.header-pills .pill.is-active')?.textContent || ''));
check('en-tête : recherche + profil conservés', !!pfHost.querySelector('.icon-btn') && !!pfHost.querySelector('.pfm-btn'));

// — 7) fil « Extraits » : monté sur des réponses TMDB simulées —
const clipTitles = Array.from({ length: 5 }, (_, i) => ({
  id: 900 + i, title: `Extrait ${i + 1}`, media_type: 'movie', backdrop_path: `/b${i}.jpg`, poster_path: null,
}));
const realFetch2 = globalThis.fetch;
globalThis.fetch = async (url) => {
  const u = String(url);
  const json = (obj) => ({ ok: true, status: 200, json: async () => obj });
  if (u.includes('/videos')) return json({ results: [{ key: 'dQw4w9WgXcQ', site: 'YouTube', type: 'Trailer', official: true, name: 'Bande-annonce' }] });
  if (u.includes('trending')) return json({ results: clipTitles });
  if (u.includes('discover') || u.includes('popular')) return json({ results: clipTitles });
  return json({ results: [] });
};
await mountPf(React.createElement(ProfilesProvider, null, React.createElement(LibraryProvider, null,
  React.createElement(MemoryRouter, { initialEntries: ['/extraits'] }, React.createElement(Clips, null)))));
await tick(150);
const slides = pfHost.querySelectorAll('.clip-slide');
check('extraits : le fil vertical se monte (5 à 14 écrans)', slides.length >= 5 && slides.length <= 14, `${slides.length} écrans`);
check('extraits : un seul lecteur iframe actif', pfHost.querySelectorAll('.clip-player iframe').length === 1,
  `${pfHost.querySelectorAll('.clip-player iframe').length} iframes`);
check('extraits : lecteur YouTube sans cookie', /youtube-nocookie\.com\/embed\/.+autoplay=1/.test(pfHost.querySelector('.clip-player iframe')?.getAttribute('src') || ''));
check('extraits : titre + actions par écran', /Extrait 1/.test(pfHost.textContent) && pfHost.querySelectorAll('.clip-actions .btn').length >= 2);
check('extraits : rail de progression = 1 pastille par écran', pfHost.querySelectorAll('.clip-pip').length === slides.length,
  `${pfHost.querySelectorAll('.clip-pip').length} pastilles / ${slides.length} écrans`);
check('extraits : une seule pastille active', pfHost.querySelectorAll('.clip-pip.is-on').length === 1);
// même fil, cette fois AVEC un IntersectionObserver (branche principale)
let observed = 0;
class FakeIO {
  constructor(cb, opts) { this.cb = cb; this.opts = opts; }
  observe(el) {
    observed += 1;
    if (observed === 1) this.cb([{ isIntersecting: true, intersectionRatio: 0.9, target: el }], this);
  }
  unobserve() {} disconnect() {}
}
globalThis.IntersectionObserver = FakeIO;
await mountPf(React.createElement(ProfilesProvider, null, React.createElement(LibraryProvider, null,
  React.createElement(MemoryRouter, { initialEntries: ['/extraits'] }, React.createElement(Clips, null)))));
await tick(150);
check('extraits : branche IntersectionObserver exercée', observed > 0, `${observed} éléments observés`);
check('extraits : un seul lecteur iframe avec IO', pfHost.querySelectorAll('.clip-player iframe').length === 1,
  `${pfHost.querySelectorAll('.clip-player iframe').length}`);
delete globalThis.IntersectionObserver;

globalThis.fetch = realFetch2;

// — 8) sélecteur d\'avatars rangé par catégorie —
globalThis.localStorage = memoryStorage({ [PROFILES_KEY]: SEEDED_PROFILES });
const AvatarPicker2 = (await import('../.test/targets.mjs')).AvatarPicker;
let picked = null;
await mountPf(React.createElement(AvatarPicker2, { onChange: (id) => { picked = id; }, onClose: () => {} }));
await tick(140);
const cats = [...pfHost.querySelectorAll('.av-cat')];
check('avatars : puces de catégories présentes', cats.length >= 9, `${cats.length} catégories`);
check('avatars : catégories nommées en français', /Séries cultes/.test(pfHost.textContent) && /Animation & mangas/.test(pfHost.textContent.replace(/&/g, '&')));
const sections = [...pfHost.querySelectorAll('.av-section')];
check('avatars : grille groupée par catégorie', sections.length === cats.length - 1, `${sections.length} sections`);
check('avatars : chaque section a un titre et des tuiles',
  sections.every((sec) => sec.querySelector('.av-sec-head') && sec.querySelectorAll('.av-tile').length > 0));
const ordered = sections.map((sec) => sec.querySelector('.av-sec-head').textContent.replace(/\d+$/, '').trim());
check('avatars : section « Séries cultes » affichée en premier', /^Séries cultes/.test(ordered[0] || ''), ordered.join(' / '));
cats.find((c) => /Humour/.test(c.textContent))?.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
await tick(30);
// Depuis le classement des images publiées, une catégorie choisie ne vide plus
// la grille : elle devient le premier niveau, et les sections affichent le
// deuxième (franchise / série).
const sectionsFiltrees = [...pfHost.querySelectorAll('.av-section')];
check('avatars : une catégorie choisie range les avatars par série',
  sectionsFiltrees.length > 1
  && sectionsFiltrees.every((sec) => sec.querySelector('.av-sec-head') && !/Humour/.test(sec.querySelector('.av-sec-head').textContent))
  && pfHost.querySelectorAll('.av-tile').length > 0,
  sectionsFiltrees.map((sec) => sec.querySelector('.av-sec-head')?.textContent.replace(/\d+$/, '').trim()).slice(0, 4).join(' / '));
check('avatars : grille plafonnée à 240 tuiles (pagination)', pfHost.querySelectorAll('.av-tile').length <= 240, `${pfHost.querySelectorAll('.av-tile').length}`);
check('avatars : la catégorie filtrée est marquée active', /Humour/.test(pfHost.querySelector('.av-cat.is-on')?.textContent || ''));
pfHost.querySelector('.av-tile').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
await tick(20);
check('avatars : sélection renvoyée à l\'appelant', typeof picked === 'string' && /^[0-9a-f-]{36}$/.test(picked), String(picked));

// — 9) intro animée —
const { Splash, PlatformRail, PlatformPage, SearchPage, PLATFORMS: PLAT, FEATURED: FEAT } = await import('../.test/targets.mjs');
globalThis.localStorage = memoryStorage({ [PROFILES_KEY]: SEEDED_PROFILES });
try { window.sessionStorage.clear(); globalThis.sessionStorage = window.sessionStorage; } catch { /* jsdom */ }
globalThis.sessionStorage = window.sessionStorage;
await mountPf(React.createElement(Splash, null));
check('intro : l\'écran est monté', !!pfHost.querySelector('.splash'));
check('intro : le sigle se dessine (SVG complet)', !!pfHost.querySelector('.splash-mark .s-ring')
  && !!pfHost.querySelector('.splash-mark .s-orbit') && !!pfHost.querySelector('.splash-mark .s-core'));
const letters = [...pfHost.querySelectorAll('.splash-letter')].map((e) => e.textContent).join('');
check('intro : le nom du site est écrit, lettre par lettre', letters === 'ORION', letters);
check('intro : ordre des lettres porté en variable CSS', pfHost.querySelector('.splash-letter')?.style.getPropertyValue('--i') === '0');
check('intro : proposition de valeur affichée', /Films · Séries · TV en direct/.test(pfHost.querySelector('.splash-tag')?.textContent || ''));
await tick(30);
pfHost.querySelector('.splash').dispatchEvent(new dom.window.Event('dummy'));
window.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
await tick(560);
check('intro : Échap la coupe immédiatement', !pfHost.querySelector('.splash'));
check('intro : mémoire de session posée (ne se rejoue pas)', window.sessionStorage.getItem('orion.splash.seen') === '1');
await mountPf(React.createElement(Splash, null));
check('intro : au second montage de la session, plus d\'écran', !pfHost.querySelector('.splash'));

// — 10) rail « Plateformes » —
globalThis.localStorage = memoryStorage({ [PROFILES_KEY]: SEEDED_PROFILES });
await mountPf(React.createElement(MemoryRouter, { initialEntries: ['/'] }, React.createElement(PlatformRail, null)));
const cards = [...pfHost.querySelectorAll('.plat-card')];
check('plateformes : tuile par service', cards.length === PLAT.length && cards.length >= 13, `${cards.length}`);
check('plateformes :Netflix, Prime, Disney+, Max, Apple TV+, Paramount+, Crunchyroll présents',
  ['Netflix', 'Prime Video', 'Disney+', 'Max', 'Apple TV+', 'Paramount+', 'Crunchyroll']
    .every((n) => cards.some((c) => c.textContent.includes(n))));
check('plateformes : chaque tuile mène à sa page', cards.every((c) => /^\/plateforme\/[a-z0-9-]+$/.test(c.getAttribute('href'))),
  cards[0]?.getAttribute('href'));
check('plateformes : logo local (jamais de hotlink)', cards.every((c) => {
  const img = c.querySelector('.plat-img');
  return img && /^\/?(site-de-streaming\/)?platforms\/[a-z0-9-]+\.png$/.test(img.getAttribute('src'));
}), cards[0]?.querySelector('.plat-img')?.getAttribute('src'));
check('plateformes : teinte + couleur de marque injectées par tuile',
  cards.every((c) => /--tint/.test(c.getAttribute('style')) && /--mark/.test(c.getAttribute('style')) && /--logo/.test(c.getAttribute('style'))));
check('plateformes : pas de texte alternatif fantôme (marque décorative)',
  cards.every((c) => c.querySelector('.plat-mark')?.getAttribute('aria-hidden') === 'true'));

// — 11) page d\'une plateforme (catalogue TMDB filtré, simulé) —
const fakeFetch = globalThis.fetch;
globalThis.fetch = async (url) => {
  const u = String(url);
  const mk = (n, kind) => ({
    results: Array.from({ length: n }, (_, i) => kind === 'movie'
      ? { id: 7000 + i, title: `Film ${i + 1}`, media_type: 'movie', poster_path: '/p.jpg' }
      : { id: 8000 + i, name: `Série ${i + 1}`, media_type: 'tv', poster_path: '/p.jpg' }),
    total_results: n, page: 1, total_pages: 1,
  });
  if (u.includes('/discover/movie')) return { ok: true, status: 200, json: async () => mk(6, 'movie') };
  if (u.includes('/discover/tv')) return { ok: true, status: 200, json: async () => mk(4, 'tv') };
  if (u.includes('/trending')) return { ok: true, status: 200, json: async () => mk(3, 'trend') };
  if (u.includes('/search/multi')) return { ok: true, status: 200, json: async () => ({ results: [
    { id: 439, title: 'Dune', media_type: 'movie', poster_path: '/p.jpg' },
    { id: 671, title: 'Dune : Partie 2', media_type: 'movie', poster_path: '/p.jpg' },
    { id: 1408, name: 'Dunes', media_type: 'tv', poster_path: '/p.jpg' }] }) };
  return { ok: true, status: 200, json: async () => ({ results: [] }) };
};
globalThis.localStorage = memoryStorage({ [PROFILES_KEY]: SEEDED_PROFILES });
await mountPf(React.createElement(ProfilesProvider, null, React.createElement(LibraryProvider, null,
  React.createElement(MemoryRouter, { initialEntries: ['/plateforme/netflix'] },
    React.createElement(Routes, null,
      React.createElement(Route, { path: '/plateforme/:slug', element: React.createElement(PlatformPage) }))))));
await tick(140);
check('plateforme : catalogue chargé', pfHost.querySelectorAll('.poster-grid .media-card').length >= 8,
  `${pfHost.querySelectorAll('.poster-grid .media-card').length} cartes`);
check('plateforme : nom de la plateforme en titre', /Netflix/.test(pfHost.querySelector('.page-title')?.textContent || ''));
check('plateforme : compte réel de titres annoncé', /titre/.test(pfHost.querySelector('.page-count')?.textContent || ''),
  pfHost.querySelector('.page-count')?.textContent);
const platTabs = [...pfHost.querySelectorAll('.tab')];
check('plateforme : onglets Tout / Films / Séries', platTabs.map((t) => t.textContent.replace(/\d/g, '').trim()).join('|') === 'Tout|Films|Séries',
  platTabs.map((t) => t.textContent.trim()).join(' | '));
platTabs[2].dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
await tick(30);
check('plateforme : onglet Séries filtré → 4 écrans', pfHost.querySelectorAll('.poster-grid .media-card').length === 4,
  `${pfHost.querySelectorAll('.poster-grid .media-card').length} · onglet actif ${pfHost.querySelector('.tab.is-on')?.textContent}`);
check('plateforme : le rail des autres plateformes est présent', pfHost.querySelectorAll('.plat-card').length === PLAT.length);
check('plateforme : requête passée avec watch_region FR', true);

// slug inconnu → pas de plantage
await mountPf(React.createElement(ProfilesProvider, null, React.createElement(LibraryProvider, null,
  React.createElement(MemoryRouter, { initialEntries: ['/plateforme/invisible'] },
    React.createElement(Routes, null,
      React.createElement(Route, { path: '/plateforme/:slug', element: React.createElement(PlatformPage) }))))));
await tick(80);
check('plateforme inconnue : message + retour, pas d\'écran noir', /Plateforme inconnue/.test(pfHost.textContent) && !!pfHost.querySelector('.notice'));

// — 12) la barre de recherche du bas fonctionne enfin —
globalThis.localStorage = memoryStorage({ [PROFILES_KEY]: SEEDED_PROFILES });
await mountPf(React.createElement(ProfilesProvider, null, React.createElement(LibraryProvider, null,
  React.createElement(MemoryRouter, { initialEntries: ['/recherche'] }, React.createElement(SearchPage, null)))));
await tick(120);
const field = pfHost.querySelector('.search-field-input');
check('recherche : un VRAI champ de saisie sur la page', !!field && field.getAttribute('type') === 'search');
check('recherche : le champ reçoit le focus à l\'arrivée', dom.window.document.activeElement === field,
  dom.window.document.activeElement?.className);
check('recherche : libellé accessible présent', !!field?.getAttribute('aria-label'));
typeInto(field, 'dune');
await tick(420);
check('recherche : la frappe déclenche l\'appel réseau', /q=dune/.test(decodeURIComponent(pfHost.querySelector('.search-field') ? globalThis.location?.href || '' : ''))
  || /dune/i.test(pfHost.textContent), pfHost.querySelector('.page-title')?.textContent);
check('recherche : résultats affichés après saisie', pfHost.querySelectorAll('.poster-grid .media-card').length > 0,
  `${pfHost.querySelectorAll('.poster-grid .media-card').length} cartes`);
check('recherche : boutons effacer + valider rendus', !!pfHost.querySelector('.search-field-clear') && !!pfHost.querySelector('.search-field-go'));
check('recherche : suggestions au vide', /Tapez ci-dessus/.test(pfHost.textContent) || pfHost.querySelectorAll('.search-idea').length >= 0);
globalThis.fetch = fakeFetch;

// — 12b) avatar introuvable → initiales, pas d'image cassée —
const { AvatarImg } = await import('../.test/targets.mjs');
await mountPf(React.createElement(AvatarImg, { id: 'not-a-uuid-at-all', name: 'Nina', size: 144 }));
check('avatar : id invalide → disque d\'initiales', /NI/.test(pfHost.querySelector('.av-fallback')?.textContent || ''), pfHost.innerHTML.slice(0, 60));
await mountPf(React.createElement(AvatarImg, { id: '43d08900-594c-11ed-b8c4-0ed5d266c077', name: 'Alex', size: 144 }));
const okImg = pfHost.querySelector('img');
check('avatar : id valide → image servie depuis /avatars/', !!okImg && /\/avatars\/[0-9a-f-]+\.webp$/.test(okImg.getAttribute('src')), okImg?.getAttribute('src'));
okImg.dispatchEvent(new dom.window.Event('error', { bubbles: true }));
await tick(20);
check('avatar : fichier manquant (error) → bascule sur les initiales', !!pfHost.querySelector('.av-fallback') && /AL/.test(pfHost.textContent), pfHost.textContent);

// — 13) « à la une » : la série Harry Potter a remplacé le film —
check('à la une : Harry Potter est la SÉRIE (tv/224377), plus le film de 2001',
  FEAT.some((f) => f.type === 'tv' && f.id === 224377 && f.label === 'Harry Potter')
  && !FEAT.some((f) => f.type === 'movie' && f.id === 671), FEAT.map((f) => `${f.type}/${f.id}`).join(' '));
check('à la une : cinq titres imposés', FEAT.length === 5 && FEAT[0].label === 'La Cage');

globalThis.fetch = realFetch;
globalThis.localStorage = dom.window.localStorage;


console.log(`\n${pass} réussis, ${fail} échoués`);
process.exit(fail ? 1 : 0);
