import { KNOWN_ROUTES } from './lib/site.js';

/**
 * Configuration centralisée du site.
 * Les clés ci-dessous sont des clés publiques d'intégration (lecteur + catalogue).
 * Pour un déploiement public à forte audience, placez TMDB_API_KEY derrière une
 * fonction serverless (Netlify/Vercel/Cloudflare) afin de ne pas l'exposer.
 */
export const TMDB_API_KEY = 'd648aedaf84faf02dc4e9c6edadb5e43';
export const TMDB_BASE = 'https://api.themoviedb.org/3';
export const TMDB_IMG = 'https://image.tmdb.org/t/p';

export const FLUXORA_BASE = 'https://fluxora.sbs';
export const FLUXORA_PK = 'KTFx4Am1dDLHnHmfmEy2RWqvioKfTd';

export const SITE_NAME = 'ORION';
/** Après l'intro, on passe d'abord par l'écran « Qui regarde ? » (parcours Netflix). */
export const SHOW_GATE_ON_START = true;

/**
 * « À la une » : titres imposés dans le carrousel d'accueil, dans cet ordre.
 * Vérifiés sur TMDB (backdrop + poster disponibles) :
 *   La Cage — série de Franck Gastambide & Sylvain Caron (2024)
 *   Harry Potter — la série HBO de 2026 (TMDB 224377), et non le film de 2001
 */
export const FEATURED = [
  { type: 'tv', id: 230003, label: 'La Cage' },
  // La SÉRIE HBO (2026, 8 épisodes, créee par Francesca Gardiner) — pas le film de 2001.
  { type: 'tv', id: 224377, label: 'Harry Potter' },
  { type: 'movie', id: 1170608, label: 'Dune : Troisième partie' },
  { type: 'movie', id: 1003596, label: 'Avengers : Doomsday' },
  { type: 'movie', id: 969681, label: 'Spider-Man : Brand New Day' },
];

/**
 * Plateformes du rail « Plateformes » de l'accueil.
 *   provider : identifiant du fournisseur TMDB (watch_region=FR) → catalogue réel
 *   logo     : fichier local miroir de image.tmdb.org (scripts/build-platforms.py)
 *   tint     : teinte du halo de la tuile · mark : couleur de la silhouette du logo
 *   mode     : 'mask' (défaut) = silhouette peinte · 'image' = PNG d'origine
 *              (le logo est peint via mask-image : une seule forme, propre, quel que
 *              soit le PNG d'origine, souvent livré sur fond noir ou blanc)
 */
export const PLATFORMS = [
  { slug: 'netflix', name: 'Netflix', provider: 8, logo: '/platforms/netflix.png', tint: '#e50914', bg: '#1e090e', mark: '#ff2937' },
  { slug: 'prime-video', name: 'Prime Video', provider: 119, logo: '/platforms/prime-video.png', tint: '#00a8e1', bg: '#071922', mark: '#1ec6ff' },
  // mode 'image' : le logo Disney+ est posé sur un aplatis, la clé laisserait un voile → on montre le PNG.
  { slug: 'disneyplus', name: 'Disney+', provider: 337, logo: '/platforms/disneyplus.png', raw: '/platforms/disneyplus-raw.png', mode: 'image', tint: '#1c3f94', bg: '#0a0e1b', mark: '#eaf1ff' },
  { slug: 'max', name: 'Max', provider: 1899, logo: '/platforms/max.png', tint: '#a970ff', bg: '#181326', mark: '#f4f1ff' },
  { slug: 'apple-tv', name: 'Apple TV+', provider: 350, logo: '/platforms/apple-tv.png', tint: '#7d8695', bg: '#13151b', mark: '#f5f5f7' },
  { slug: 'paramount', name: 'Paramount+', provider: 531, logo: '/platforms/paramount.png', tint: '#0064ff', bg: '#071226', mark: '#eaf1ff' },
  { slug: 'crunchyroll', name: 'Crunchyroll', provider: 283, logo: '/platforms/crunchyroll.png', tint: '#f47521', bg: '#1f140f', mark: '#ff933f' },
  { slug: 'canalplus', name: 'Canal+', provider: 381, logo: '/platforms/canalplus.png', tint: '#1f4fa8', bg: '#0a101d', mark: '#f2f5ff' },
  { slug: 'mubi', name: 'MUBI', provider: 11, logo: '/platforms/mubi.png', tint: '#6f7bd8', bg: '#121422', mark: '#f2f4ff' },
  { slug: 'arte', name: 'Arte', provider: 234, logo: '/platforms/arte.png', tint: '#e4002b', bg: '#1e0810', mark: '#ff1e56' },
  { slug: 'adn', name: 'ADN', provider: 415, logo: '/platforms/adn.png', tint: '#0bb4f0', bg: '#081a24', mark: '#4dc8ff' },
  { slug: 'm6plus', name: 'M6+', provider: 147, logo: '/platforms/m6plus.png', tint: '#f472b6', bg: '#1f131e', mark: '#f2f5ff' },
  { slug: 'pluto-tv', name: 'Pluto TV', provider: 300, logo: '/platforms/pluto-tv.png', tint: '#e6c000', bg: '#1e1b0c', mark: '#ffd45d' },
];
export const DEFAULT_LANG = 'fr-FR';
/** Région des catalogues (filtre « avec_watch_providers » de TMDB). */
export const WATCH_REGION = 'FR';

/**
 * Celyntor Network — emplacement prêt à brancher, inactif par défaut.
 * /api/network/creator/reference répond 401 « Accès privé. Copiez un nouveau prompt
 * depuis Celyntor. » : il faut le prompt copié depuis ton espace créateur, pas la clé TMDB.
 * Renseigne `prompt` (et/ou `token`) ci-dessous → la rangée apparaît sur l'accueil.
 * Voir src/lib/celyntor.js.
 */
export const CELNTOR = {
  endpoint: 'https://celyntor.xyz/api/network/creator/reference',
  prompt: '', // ex. '…' — prompt copié depuis https://celyntor.xyz (espace créateur)
  token: '', // ou un jeton porteur si ton plan Celyntor en fournit un
};

/** Collections TMDB vérifiées pour la page « Sagas » */
export const SAGAS = [
  { id: 86311, label: 'Univers Marvel', accent: '#e8c184' },
  { id: 10, label: 'Star Wars', accent: '#7ec8ff' },
  { id: 1241, label: 'Harry Potter', accent: '#c99a6a' },
  { id: 119, label: 'Le Seigneur des anneaux', accent: '#d9b56c' },
  { id: 726871, label: 'Dune', accent: '#dfa86b' },
  { id: 263, label: 'The Dark Knight', accent: '#8fa3c4' },
  { id: 404609, label: 'John Wick', accent: '#7fb8d8' },
  { id: 131635, label: 'Hunger Games', accent: '#d8a25f' },
  { id: 2344, label: 'Matrix', accent: '#7fd6a8' },
  { id: 645, label: 'James Bond', accent: '#c7b28b' },
  { id: 8945, label: 'Mad Max', accent: '#e08b5c' },
  { id: 87359, label: 'Mission impossible', accent: '#9fb3d9' },
  { id: 531241, label: 'Spider-Man (MCU)', accent: '#e07070' },
  { id: 573436, label: 'Spider-Man : New Generation', accent: '#c87bd9' },
  { id: 573436, label: 'Spider-Verse', accent: '#c87bd9' },
  { id: 528, label: 'Terminator', accent: '#8fa9c9' },
  { id: 8091, label: 'Alien', accent: '#8bc7b6' },
  { id: 87096, label: 'Avatar', accent: '#70b9e0' },
  { id: 284433, label: 'Gardiens de la Galaxie', accent: '#b288e8' },
  { id: 131295, label: 'Captain America', accent: '#82a9d8' },
  { id: 1022790, label: 'Vice-Versa', accent: '#e5a4b8' },
  { id: 422837, label: 'Blade Runner', accent: '#d98a6c' },
].filter((saga, i, arr) => arr.findIndex((s) => s.id === saga.id) === i);

/**
 * Galerie privée (page /maj-galerie, volontairement non listée dans le menu).
 *
 * Le site est statique : il n'a pas de serveur. L'ajout d'images se fait donc
 * depuis le navigateur, par l'API de GitHub, avec un jeton saisi à la main.
 *   branch   : la branche SERVIE par Pages — les images sont publiées sans rebuild.
 *   manifest : le fichier que lit la page publique /galerie.
 *   passHash : SHA-256 du mot de passe de la page. COSMÉTIQUE : le code est
 *              public, la vraie barrière est le jeton (scope « Contents »,
 *              un seul dépôt, jamais enregistré, révoquable).
 */
/**
 * Compte et dépôt qui hébergent le site.

 * Sur une adresse « *.github.io », les deux se lisent dans l'URL : renommer le
 * compte, ou changer le nom du dépôt, ne demande donc aucune retouche de code —
 * la page /maj-galerie publie d'elle-même au bon endroit. Sur un nom de domaine
 * personnel, l'URL ne dit rien : on retombe sur les valeurs ci-dessous, à mettre
 * à jour en même temps que le réglage Pages.
 */
const COMTE_PAR_DEFAUT = 'anonyme89220-del';
const DEPOT_PAR_DEFAUT = 'site-de-streaming';

const heberge = () => {
  if (typeof window === 'undefined' || !window.location) return null;
  const hote = window.location.hostname || '';
  if (!hote.endsWith('.github.io')) return null;
  const seg = (window.location.pathname || '').split('/').filter(Boolean);
  const dossier = seg.find((s) => !/\.html?$/i.test(s) && !KNOWN_ROUTES.includes(s));
  return { owner: hote.slice(0, -'.github.io'.length), repo: dossier || null };
};

const heberge_ = heberge();
export const GITHUB_ACCOUNT = (heberge_ && heberge_.owner) || COMTE_PAR_DEFAUT;
export const GITHUB_REPO = (heberge_ && heberge_.repo) || DEPOT_PAR_DEFAUT;

export const GALLERY = {
  owner: GITHUB_ACCOUNT,
  repo: GITHUB_REPO,
  branch: 'gh-pages',
  folder: 'images',
  manifest: 'data/gallery.json',
  maxSide: 720,
  quality: 0.82,
  batchSize: 40,
  passHash: '43cb0d474a231aed62882e43d8e3b9fe6f7b081630c9ec26aebeac17be239f38',
};
