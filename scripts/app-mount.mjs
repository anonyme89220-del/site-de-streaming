/* eslint-disable no-console */
/**
 * Test de montage CLIENT réel (jsdom) : monte l'application complète, laisse
 * les useEffect tourner, alimente les API par un faux fetch, et vérifie que
 * l'écran n'est pas vide. C'est le test qui manquait : le smoke SSR ne rend
 * jamais l'état « données reçues » (les useEffect n'y tournent pas).
 *
 * Lancer via `npm run test:app`.
 */
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
import { seedProfiles } from './test-seed.mjs';   // sans dépendance React → import statique sûr
import React from 'react';

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: 'https://orion.test/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.navigator = dom.window.navigator;
// jsdom déclare un poste d'un seul cœur et aucune mémoire : sans cette
// simulation de machine normale, le site choisirait le décor réduit (voir
// scripts/decor.mjs, qui vérifie justement les deux niveaux).
for (const [champ, valeur] of [['deviceMemory', 8], ['hardwareConcurrency', 8]]) {
  try { Object.defineProperty(dom.window.navigator, champ, { get: () => valeur, configurable: true }); } catch { /* figé */ }
}
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;
globalThis.Event = dom.window.Event;
globalThis.MouseEvent = dom.window.MouseEvent;
globalThis.CustomEvent = dom.window.CustomEvent;
globalThis.KeyboardEvent = dom.window.KeyboardEvent;
globalThis.getComputedStyle = dom.window.getComputedStyle;
globalThis.localStorage = dom.window.localStorage;
seedProfiles(dom.window.localStorage);
// Les tests de routes rendent le site « déjà ouvert » : sans ça, l'intro jouerait
// au premier montage et renverrait vers /profils en plein milieu des assertions.
dom.window.sessionStorage.setItem('orion.splash.seen', '1');
dom.window.sessionStorage.setItem('orion.gate.seen', '1');
globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
globalThis.cancelAnimationFrame = clearTimeout;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

/* ---------- faux backends (formes réelles TMDB / Fluxora) ---------- */
const movie = (id, title) => ({
  id, title, overview: 'Un résumé assez long pour remplir la fiche du film.',
  poster_path: `/p${id}.jpg`, backdrop_path: `/b${id}.jpg`,
  vote_average: 7.5 + (id % 20) / 10, release_date: '2025-06-12', genre_ids: [28, 12], media_type: 'movie',
});
const serie = (id, name) => ({
  id, name, overview: 'Une série.', poster_path: `/s${id}.jpg`, backdrop_path: `/sb${id}.jpg`,
  vote_average: 8.1, first_air_date: '2024-02-01', genre_ids: [18], media_type: 'tv',
});
const CHANNELS = [
  { slug: 'tf1-fhd-b', name: 'TF1 FHD', category: 'Généralistes', country: 'France', logo: '/x.svg' },
  { slug: 'france-2-hd-b', name: 'FRANCE 2 HD', category: 'Généralistes', country: 'France', logo: '/x.svg' },
  { slug: 'arte-fhd-s', name: 'ARTE FHD', category: 'Documentaire', country: 'France', logo: '/x.svg' },
  { slug: 'bein-sports-1-fhd-b', name: 'BEIN SPORTS 1 FHD', category: 'Sport', country: 'France', logo: '/x.svg' },
  { slug: 'chaine-inconnue-77', name: 'CHAINE INCONNUE 77', category: 'Sport', country: 'France', logo: 'https://fluxora.sbs/api/tv/logo/chaine-inconnue-77.svg' },
  { slug: 'm6-fhd-b', name: 'M6 FHD', category: 'Généralistes', country: 'France', logo: '/x.svg' },
];
const ROUTES = {
  '/trending/all/week': { results: [movie(1, 'Dune'), serie(2, 'Severance'), movie(3, 'Oppenheimer')] },
  '/movie/now_playing': { results: [movie(4, 'Nouveauté A'), movie(5, 'Nouveauté B')] },
  '/movie/popular': { results: Array.from({ length: 12 }, (_, i) => movie(100 + i, `Populaire ${i}`)) },
  '/tv/popular': { results: Array.from({ length: 8 }, (_, i) => serie(200 + i, `Série ${i}`)) },
  '/movie/top_rated': { results: Array.from({ length: 6 }, (_, i) => movie(300 + i, `Culte ${i}`)) },
  // « À la une » : les cinq titres imposés, avec leur intitulé réel TMDB
  '/tv/230003': { ...serie(230003, 'La Cage') },
  '/tv/224377': { ...serie(224377, 'Harry Potter') },
  '/movie/1170608': { ...movie(1170608, 'Dune : Troisième partie') },
  '/movie/1003596': { ...movie(1003596, 'Avengers : Doomsday') },
  '/movie/969681': { ...movie(969681, 'Spider-Man : Brand New Day') },
  '/genre/movie/list': { genres: [{ id: 28, name: 'Action' }, { id: 12, name: 'Aventure' }] },
  '/genre/tv/list': { genres: [{ id: 18, name: 'Drame' }] },
};
globalThis.fetch = async (url) => {
  const u = String(url);
  if (u.includes('/api/tv/channels')) {
    return { ok: true, status: 200, json: async () => ({ success: true, data: CHANNELS, pagination: { page: 1, per_page: 100, total: CHANNELS.length, total_pages: 1 } }) };
  }
  if (u.includes('/api/tv/')) return { ok: true, status: 200, json: async () => ({ success: true, data: [] }) };
  if (u.includes('fluxora.sbs')) return { ok: true, status: 200, json: async () => ({ success: true, data: [], pagination: { total_pages: 1 } }) };
  // Le manifeste de la galerie est lu en chemin relatif (« /data/gallery.json ») :
  // on le sert avant toute logique TMDB, sinon new URL() rechigne sur un chemin nu.
  if (u.includes('data/gallery.json')) {
    return { ok: true, status: 200, json: async () => ({ version: 1, updated: '2027-01-01T10:00:00.000Z', count: 2, items: [
      { file: 'alpha.webp', src: 'images/alpha.webp', name: 'Alpha', width: 720, height: 480, bytes: 41200, added: '2027-01-01T10:00:00.000Z' },
      { file: 'beta.webp', src: 'images/beta.webp', name: 'Bêta', width: 720, height: 540, bytes: 38900, added: '2027-01-01T09:00:00.000Z' },
    ] }) };
  }
  const path = (/^https?:/.test(u) ? new URL(u).pathname : u).replace(/^\/3/, '');
  const hit = ROUTES[path];
  if (hit) return { ok: true, status: 200, json: async () => hit };
  if (path.startsWith('/movie/') || path.startsWith('/tv/') || path.startsWith('/person/')) {
    const id = Number(path.split('/')[2]);
    const base = { ...movie(id, `Titre ${id}`), runtime: 128, genres: [{ id: 28, name: 'Action' }], credits: { cast: [] }, videos: { results: [] }, similar: { results: [] }, recommendations: { results: [] }, seasons: [], number_of_seasons: 1 };
    return { ok: true, status: 200, json: async () => base };
  }
  return { ok: true, status: 200, json: async () => ({ results: [movie(500, 'Découverte A'), movie(501, 'Découverte B')], total_results: 2, total_pages: 1, page: 1, genres: [] }) };
};

const { createRoot } = await import('react-dom/client');
const { act } = await import('react');
const { MemoryRouter } = await import('react-router-dom');
const { App, LibraryProvider, ProfilesProvider } = await import('../.test/targets.mjs');

let pass = 0; let fail = 0;
const check = (label, cond, extra = '') => {
  if (cond) { pass += 1; console.log(`  ✓ ${label}`); }
  else { fail += 1; console.log(`  ✗ ${label} ${extra}`); }
};

/** Capture les erreurs de rendu React (sinon elles sont avalées par la console). */
const errors = [];
const origError = console.error;
console.error = (...args) => {
  const text = args.map((a) => (a && a.message ? a.message : String(a))).join(' ');
  if (/hook|Rendered|Cannot read|undefined is not|is not a function|Minified React error/i.test(text)) errors.push(text);
};

async function renderAt(route, { settle = 8 } = {}) {
  errors.length = 0;
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      React.createElement(React.StrictMode, null,
        React.createElement(ProfilesProvider, null,
          React.createElement(LibraryProvider, null,
            React.createElement(MemoryRouter, { initialEntries: [route] }, React.createElement(App, null)))))
    );
  });
  for (let i = 0; i < settle; i += 1) {
    // laisse les promesses de fetch se résoudre puis les effets s'exécuter
    await act(async () => { await new Promise((r) => setTimeout(r, 25)); });
  }
  return { host, root };
}

console.log('\n【 Accueil « / » — le chemin qui plantait 】');
const home = await renderAt('/');
const html = home.host.innerHTML;
check('la page n’est pas vide', html.length > 3000, `${html.length} octets`);
check('aucune erreur React (hooks, rendu…)', errors.length === 0, errors.slice(0, 2).join(' | '));
check('héro affiché avec un titre', !!home.host.querySelector('.hero .hero-title'), home.host.querySelector('.hero .hero-title')?.textContent || 'absent');
check('rangée « Tendances » avec cartes', (home.host.querySelectorAll('.media-card').length) > 20, `${home.host.querySelectorAll('.media-card').length}`);
check('rangée « Films populaires » présente', [...home.host.querySelectorAll('.section-title')].some((h) => h.textContent.includes('Films populaires')));
check('rail de chaînes TV à la une (5 sélectionnées)', home.host.querySelectorAll('.channel-rail .ch-card').length === 5, `${home.host.querySelectorAll('.channel-rail .ch-card').length}`);
check('au moins un vrai logo affiché dans le rail', !!home.host.querySelector('.ch-logo.has-img img'));
check('masques de bord présents sur les rails', home.host.querySelectorAll('.rail-fade').length >= 2);
check('carrousel : puces nommées + flèches du héro', !!home.host.querySelector('.hero-nav')
  && home.host.querySelectorAll('.hero-tab').length >= 5, `${home.host.querySelectorAll('.hero-tab').length} puces`);
const uneLabels = [...home.host.querySelectorAll('.hero-tab')].slice(0, 5).map((b) => b.textContent.trim());
const EXPECTED_UNE = ['La Cage', 'Harry Potter', 'Dune : Troisième partie', 'Avengers : Doomsday', 'Spider-Man : Brand New Day'];
check('à la une : les 5 titres demandés ouvrent le carrousel, dans l’ordre',
  JSON.stringify(uneLabels) === JSON.stringify(EXPECTED_UNE), uneLabels.join(' | '));
check('à la une : « La Cage » (Gastambide) en premier', uneLabels[0] === 'La Cage', uneLabels[0]);
check('à la une : Harry Potter est la série (plus le film de 2001)', uneLabels[1] === 'Harry Potter', uneLabels[1]);
check('filtre anti-crash : aucun message d’erreur affiché', !home.host.querySelector('.crash-screen'));

// navigation interne : un rail vide qui se remplit = le bug
console.log('\n【 Rejeu exact du bug — rangée vide puis remplie 】');
const { MediaRow } = await import('../.test/targets.mjs');
errors.length = 0;
const host2 = document.createElement('div');
document.body.appendChild(host2);
const root2 = createRoot(host2);
const rowProps = { title: 'Test', type: 'movie' };
await act(async () => { root2.render(React.createElement(ProfilesProvider, null, React.createElement(LibraryProvider, null, React.createElement(MemoryRouter, null, React.createElement(MediaRow, { ...rowProps, items: [] }))))); });
const emptyOk = host2.innerHTML === ''; // le composant doit rendre null sans casser
await act(async () => { root2.render(React.createElement(LibraryProvider, null, React.createElement(MemoryRouter, null, React.createElement(MediaRow, { ...rowProps, items: [movie(9, 'Après')] })))); });
check('rangée vide → ne plante pas', emptyOk);
check('rangée vide → puis remplie → 1 carte rendue', host2.querySelectorAll('.media-card').length === 1, `${host2.querySelectorAll('.media-card').length}`);
check('aucune erreur de hooks au re-rendu', errors.length === 0, errors.slice(0, 1).join(''));

console.log('\n【 TV en direct « /tv » 】');
const tv = await renderAt('/tv');
check('aucune erreur React', errors.length === 0, errors.slice(0, 2).join(' | '));
check('tuiles de chaînes rendues', tv.host.querySelectorAll('.ch-card').length >= 6, `${tv.host.querySelectorAll('.ch-card').length}`);
check('barre de filtres présente', !!tv.host.querySelector('.tv-filterbar'));
check('recherche de chaîne présente', !!tv.host.querySelector('.tv-search'));
check('logos réels affichés', tv.host.querySelectorAll('.ch-logo.has-img').length >= 5, `${tv.host.querySelectorAll('.ch-logo.has-img').length}`);
check('chaîne sans logo réel → badge typographique', tv.host.querySelectorAll('.ch-badge').length === 1, `${tv.host.querySelectorAll('.ch-badge').length}`);
check('la chaîne sans logo n’affiche pas le SVG générateur', !tv.host.querySelector('img[src*="/api/tv/logo/"]'));

console.log('\n【 Lecture TV « /tv/watch/tf1-fhd-b » 】');
const watch = await renderAt('/tv/watch/tf1-fhd-b');
check('aucune erreur React', errors.length === 0, errors.slice(0, 2).join(' | '));
check('en-tête de lecture rendu', !!watch.host.querySelector('.watch-title'), watch.host.querySelector('.watch-title')?.textContent || 'absent');
check('zapping : pastilles de chaînes voisines', watch.host.querySelectorAll('.ch-chip').length >= 1, `${watch.host.querySelectorAll('.ch-chip').length}`);
check('iframe du flux présente', !!watch.host.querySelector('iframe'));

console.log('\n【 Catalogue « /films » et fiche « /title/movie/27205 » 】');
const films = await renderAt('/films');
check('/films : aucune erreur React', errors.length === 0, errors.slice(0, 2).join(' | '));
check('/films : cartes rendues', films.host.querySelectorAll('.media-card').length >= 1, `${films.host.querySelectorAll('.media-card').length}`);
const detail = await renderAt('/title/movie/27205');
check('/title : aucune erreur React', errors.length === 0, errors.slice(0, 2).join(' | '));
check('/title : titre affiché', detail.host.innerHTML.includes('Titre 27205'));

console.log('\n【 Filet de sécurité — un composant qui plante 】');
{
  const { ErrorBoundary } = await import('../.test/targets.mjs');
  const Bomb = () => { throw new Error('boom de test'); };
  const host3 = document.createElement('div');
  document.body.appendChild(host3);
  const root3 = createRoot(host3);
  console.error = () => {};
  await act(async () => {
    root3.render(React.createElement(ErrorBoundary, null, React.createElement(React.StrictMode, null, React.createElement(Bomb, null))));
  });
  console.error = origError;
  const screen = host3.querySelector('.crash-screen');
  check('écran d’erreur affiché au lieu d’une page noire', !!screen);
  check('le message technique est lisible', (screen?.textContent || '').includes('boom de test'));
  check('un bouton de rechargement est proposé', !!host3.querySelector('.crash-actions button'));
}

console.error = origError;

console.log('\n【 Rail « Plateformes » (accueil) 】');
{
  const cards = [...home.host.querySelectorAll('.plat-card')];
  check('plateformes : 13 tuiles au-dessus des tendances', cards.length === 13, `${cards.length}`);
  const first = cards[0];
  check('plateformes : la 1re tuile est Netflix et mène bien à sa page',
    /Netflix/.test(first?.textContent || '') && first?.getAttribute('href') === '/plateforme/netflix', first?.getAttribute('href'));
  check('plateformes : le rail précède la rangée « Top 10 du jour »',
    (() => {
      const rail = home.host.querySelector('.plat-rail');
      const row = [...home.host.querySelectorAll('.section-title')].find((h) => /Top 10 du jour/.test(h.textContent));
      return !!rail && !!row && !!(rail.compareDocumentPosition(row) & 4);  // DOCUMENT_POSITION_FOLLOWING
    })());
  check('plateformes : aucune URL absolue vers image.tmdb.org',
    !/image\.tmdb\.org\/t\/p[^"]*platform/.test(home.host.innerHTML));
}

// ---------- La une : le titre d'abord, la mention dessous ----------
{
  const titre = home.host.querySelector('.hero-title');
  const mention = home.host.querySelector('.hero-eyebrow');
  check('la une : le titre est bien rendu', !!titre && titre.textContent.trim().length > 1, titre?.textContent);
  check('la une : « à la une · 1/n » est APRÈS le titre',
    !!titre && !!mention
    && !!(titre.compareDocumentPosition(mention) & 4)   // DOCUMENT_POSITION_FOLLOWING
    && /à la une/i.test(mention.textContent), mention?.textContent.trim());
  const onglets = [...home.host.querySelectorAll('.hero-tab')];
  check('la une : plusieurs contenus proposés, dont Harry Potter',
    onglets.length >= 2 && onglets.some((t) => /Harry Potter/i.test(t.textContent)),
    onglets.map((t) => t.textContent.trim().slice(0, 18)).join(' | '));
  const hp = onglets.find((t) => /Harry Potter/i.test(t.textContent));
  if (hp) {
    hp.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
    await act(async () => { await new Promise((r) => setTimeout(r, 60)); });
    const titre2 = home.host.querySelector('.hero-title');
    const mention2 = home.host.querySelector('.hero-eyebrow');
    check('la une : Harry Potter prend le même gabarit (titre au-dessus)',
      /Harry Potter/i.test(titre2?.textContent || '')
      && !!(titre2?.compareDocumentPosition(mention2) & 4), `${titre2?.textContent} · ${mention2?.textContent.trim()}`);
  }
}

// ---------- Habillage « soirée » : guirlande, neige, humeurs, surprise ----------
{
  // Le décor n'est monté qu'une fois le premier tracé terminé (requestIdleCallback,
  // ou une macrotâche ailleurs) : on lui laisse quelques tours de boucle.
  for (let i = 0; i < 12 && !document.querySelector('.yl-lights'); i += 1) {
    await act(async () => { await new Promise((r) => setTimeout(r, 25)); });
  }
  const guirlande = home.host.parentElement.querySelector('.yl-lights') || document.querySelector('.yl-lights');
  check('guirlande : trois rangées d’ampules, décorative', !!guirlande && guirlande.children.length === 3,
    guirlande ? `${guirlande.children.length} rangée(s)` : 'absente');
  check('guirlande : jamais lue par un lecteur d’écran', guirlande?.getAttribute('aria-hidden') === 'true');
  const neige = document.querySelector('.yl-snow');
  check('neige : une trentaine de flocons, décoratifs', !!neige && neige.children.length > 20
    && neige.getAttribute('aria-hidden') === 'true',
    neige ? `${neige.children.length} flocon(s)` : 'absente');
  // jsdom n'applique pas les feuilles de style : la non-interceptation des clics
  // se vérifie dans le CSS livré, sinon la neige bloquerait toute la page.
  const css = await readFile(new URL('../src/theme-fetes.css', import.meta.url), 'utf8');
  const blocNeige = css.slice(css.indexOf('.yl-snow'), css.indexOf('.yl-flake'));
  check('neige : le style rend la couche transparente aux clics', /pointer-events:\s*none/.test(blocNeige), blocNeige.trim().slice(0, 60));
  check('neige : l’animation se coupe si l’utilisateur limite les mouvements',
    /prefers-reduced-motion[\s\S]*\.yl-snow\s*\{\s*display:\s*none/.test(css));

  const humeurs = [...home.host.querySelectorAll('.yl-mood')];
  check('humeurs : quatre pastilles « Selon ton humeur »', humeurs.length === 4, `${humeurs.length}`);
  check('humeurs : chaque pastille pointe vers un genre du catalogue',
    humeurs.every((a) => /^\/films\?genre=\d+$/.test(a.getAttribute('href') || '')),
    humeurs.map((a) => a.getAttribute('href')).join(', '));

  const bandeau = home.host.querySelector('.yl-surprise');
  check('bandeau : « En panne d’inspiration ? » présent sur l’accueil', !!bandeau);
  const tirer = bandeau?.querySelector('.yl-surprise-btn');
  check('bandeau : le bouton Surprends-moi existe', !!tirer);
  check('bandeau : quatre raccourcis d’ambiance', (bandeau?.querySelectorAll('.yl-chip') || []).length === 4,
    `${(bandeau?.querySelectorAll('.yl-chip') || []).length}`);
}

console.log('\n【 Première visite : intro puis « Qui regarde ? » 】');
{
  dom.window.sessionStorage.clear();
  const fresh = await renderAt('/');
  check('intro : présente au tout premier chargement', !!fresh.host.querySelector('.splash'));
  check('intro : sigle + nom visibles', !!fresh.host.querySelector('.splash-mark') && fresh.host.querySelector('.splash-name')?.textContent === 'ORION');
  await act(async () => {
    dom.window.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  });
  for (let i = 0; i < 26; i += 1) await act(async () => { await new Promise((r) => setTimeout(r, 25)); });
  check('intro : effacée après Échap', !fresh.host.querySelector('.splash'));
  check('parcours : on atterrit sur le choix du profil', /Qui regarde|profil/i.test(fresh.host.textContent),
    fresh.host.querySelector('.page-title')?.textContent || fresh.host.textContent.slice(0, 60));
  dom.window.sessionStorage.setItem('orion.splash.seen', '1');
  dom.window.sessionStorage.setItem('orion.gate.seen', '1');
}


/* ---------- Galerie : page publique + zone d'ajout ---------- */
console.log('\n【 Galerie 】');
const gal = await renderAt('/galerie');
check('galerie : la page publique se monte', !!gal.host.querySelector('.gallery-page'));
check('galerie : les images du manifeste sont rendues', gal.host.querySelectorAll('.gal-item img').length === 2,
  `(${gal.host.querySelectorAll('.gal-item img').length} img)`);
check('galerie : le compteur annonce le bon total', /2 images/.test(gal.host.textContent));
check('galerie : aucune erreur React', errors.length === 0, errors.slice(0, 2).join(' | '));

const admin = await renderAt('/maj-galerie');
check('ajout : l’écran de verrouillage est présenté', !!admin.host.querySelector('.gal-gate'));
check('ajout : aucun jeton pré-rempli dans le code', !admin.host.innerHTML.includes('ghp_') && !admin.host.innerHTML.includes('github_pat_'));
check('ajout : le mot de passe est de type password', !!admin.host.querySelector('input[type="password"]'));
check('ajout : aucune erreur React', errors.length === 0, errors.slice(0, 2).join(' | '));


/* ---------- Avatars issus de la galerie publiée ---------- */
console.log('\n【 Un profil peut utiliser une image publiée comme avatar 】');
dom.window.localStorage.setItem('orion.profiles.v1', JSON.stringify({
  profiles: [{ id: '00000000-0000-4000-8000-0000000000aa', name: 'Alex', avatar: 'images/voltron.webp', kid: false }],
  current: '00000000-0000-4000-8000-0000000000aa',
}));
const withGalleryAvatar = await renderAt('/profils');
const avImg = withGalleryAvatar.host.querySelector('.pf-avatar img');
check('l’avatar « images/… » n’est pas remplacé par les initiales', !!avImg,
  withGalleryAvatar.host.querySelector('.av-fallback') ? 'retombé sur les initiales' : 'aucune image');
check('l’avatar pointe bien sur le fichier publié', !!avImg && /images\/voltron\.webp$/.test(avImg.getAttribute('src') || ''),
  avImg ? avImg.getAttribute('src') : '-');
check('aucune erreur React avec un avatar du dépôt', errors.length === 0, errors.slice(0, 2).join(' | '));


console.log(`\n${pass} réussis, ${fail} échoués`);
process.exit(fail ? 1 : 0);
