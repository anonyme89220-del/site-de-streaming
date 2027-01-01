import { FLUXORA_BASE, FLUXORA_PK } from '../config';

/**
 * URL du lecteur Zenix (Fluxora).
 * type: 'movie' | 'tv' ; lang: 'vf' | 'vo'
 */
export function zenixUrl({ tmdb, type = 'movie', season = 1, episode = 1, lang = 'vf', pk = FLUXORA_PK }) {
  const params = new URLSearchParams({
    tmdb: String(tmdb),
    type,
    lang,
  });
  if (type === 'tv') {
    params.set('season', String(season));
    params.set('episode', String(episode));
  }
  if (pk) params.set('pk', pk);
  return `${FLUXORA_BASE}/embed/zenix?${params.toString()}`;
}

export function tvChannelUrl(slug) {
  return `${FLUXORA_BASE}/embed/tv/${encodeURIComponent(slug)}`;
}

export function channelLogo(channel) {
  return channel?.logo || `${FLUXORA_BASE}/api/tv/logo/${encodeURIComponent(channel?.slug || '')}.svg`;
}

let channelsCache = null;

/** Récupère toutes les chaînes TV du catalogue public Fluxora (paginaison). */
export async function getAllChannels({ force = false } = {}) {
  if (channelsCache && !force) return channelsCache;
  const channels = [];
  let page = 1;
  let totalPages = 1;
  do {
    const res = await fetch(`${FLUXORA_BASE}/api/tv/channels?page=${page}&per_page=100`);
    if (!res.ok) throw new Error(`Chaînes TV indisponibles (${res.status})`);
    const json = await res.json();
    channels.push(...(json.data || []));
    totalPages = Number(json.pagination?.total_pages) || 1;
    page += 1;
  } while (page <= totalPages && page <= 15);
  channelsCache = channels;
  return channels;
}

/** Catégories détectées dans le catalogue TV, triées par volume. */
export function channelCategories(channels) {
  const counts = new Map();
  channels.forEach((c) => {
    const cat = c.category || 'Autres';
    counts.set(cat, (counts.get(cat) || 0) + 1);
  });
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({ name, count }));
}

/** Derniers ajouts / sorties du catalogue Fluxora (API publique, CORS ouvert). */
export async function getFluxoraReleases(limit = 20) {
  const res = await fetch(`${FLUXORA_BASE}/api/releases?date_field=added&limit=${limit}`);
  if (!res.ok) throw new Error(`Sorties indisponibles (${res.status})`);
  const json = await res.json();
  return json.items || [];
}

/** Vérifie la disponibilité d'un contenu sans jamais masquer le lecteur sur erreur. */
export async function checkAvailability({ tmdb, type, season = 1, episode = 1 }) {
  try {
    const params = new URLSearchParams({ tmdb: String(tmdb), type, season: String(season), episode: String(episode) });
    const res = await fetch(`${FLUXORA_BASE}/api/embed-player/availability?${params}`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}
