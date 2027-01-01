/**
 * Point d'intégration Celyntor Network — optionnel, désactivé par défaut.
 *
 * État vérifié : https://celyntor.xyz/api/network/creator/reference renvoie
 *   HTTP 401 {"error":"Accès privé. Copiez un nouveau prompt depuis Celyntor."}
 * La clé TMDB (d648aedaf84faf02dc4e9c6edadb5e43) n'y donne aucun accès : c'est un
 * espace réservé aux créateurs, authentifié par un prompt copié depuis l'interface
 * Celyntor — pas par une clé API classique.
 *
 * → Pour l'activer plus tard, sans toucher au reste du code :
 *   1. Renseigne CELNTOR (src/config.js) avec le prompt et/ou le token copié depuis
 *      ton espace créateur https://celyntor.xyz
 *   2. Ajuste `mapNetworkItem` ci-dessous si le schéma retourné diffère.
 *   3. `getCelyntorRail()` renverra alors une rangée { title, items } affichée sur
 *      l'accueil entre les rails de contenus et les chaînes TV.
 *
 * Tant que rien n'est configuré, ces fonctions sont des no-op silencieux :
 * le site tourne intégralement avec TMDB + Fluxora seuls.
 */
import { CELNTOR } from '../config';

export const celyntorEnabled = () => Boolean(CELNTOR?.prompt || CELNTOR?.token);

function headers() {
  const h = { Accept: 'application/json' };
  if (CELNTOR?.token) h.Authorization = `Bearer ${CELNTOR.token}`;
  if (CELNTOR?.prompt) h['X-Celyntor-Prompt'] = CELNTOR.prompt;
  return h;
}

/**
 * Normalise une entrée réseau Celyntor vers la forme attendue par MediaCard.
 * À caler une fois le vrai schéma connu (le endpoint répond 401 aujourd'hui).
 */
export function mapNetworkItem(raw = {}) {
  const type = raw.type || raw.kind || (raw.seasons || raw.episodes ? 'tv' : 'movie');
  return {
    id: raw.tmdb || raw.tmdb_id || raw.id,
    media_type: type,
    title: raw.title || raw.name,
    poster_path: raw.poster_path || raw.poster || null,
    backdrop_path: raw.backdrop_path || raw.backdrop || null,
    vote_average: raw.rating ?? raw.vote_average ?? null,
    release_date: raw.release_date || raw.first_air_date || '',
  };
}

/** Rangée optionnelle affichée sur l'accueil (retourne null si non configuré). */
export async function getCelyntorRail() {
  if (!celyntorEnabled()) return null;
  const endpoint = CELNTOR?.endpoint || 'https://celyntor.xyz/api/network/creator/reference';
  try {
    const res = await fetch(endpoint, { headers: headers(), signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null; // 401 tant que le prompt n'est pas renseigné
    const data = await res.json();
    const items = (data.items || data.results || data.network || [])
      .map(mapNetworkItem)
      .filter((i) => i.id && i.title);
    if (!items.length) return null;
    return { title: data.title || 'Sélection Celyntor', items: items.slice(0, 20) };
  } catch {
    return null; // jamais bloquant pour le rendu de la page
  }
}
