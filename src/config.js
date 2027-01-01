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

/**
 * « À la une » : titres imposés dans le carrousel d'accueil, dans cet ordre.
 * Vérifiés sur TMDB (backdrop + poster disponibles) :
 *   La Cage — série de Franck Gastambide & Sylvain Caron (2024)
 */
export const FEATURED = [
  { type: 'tv', id: 230003, label: 'La Cage' },
  { type: 'movie', id: 671, label: 'Harry Potter à l\'école des sorciers' },
  { type: 'movie', id: 1170608, label: 'Dune : Troisième partie' },
  { type: 'movie', id: 1003596, label: 'Avengers : Doomsday' },
  { type: 'movie', id: 969681, label: 'Spider-Man : Brand New Day' },
];
export const DEFAULT_LANG = 'fr-FR';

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
