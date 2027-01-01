import { TMDB_API_KEY, TMDB_BASE, TMDB_IMG, DEFAULT_LANG } from '../config';

let genreCache = null;

/** Requête générique vers l'API TMDB v3 (CORS ouvert, FR par défaut). */
export async function tmdb(path, params = {}, signal) {
  const url = new URL(`${TMDB_BASE}${path}`);
  url.searchParams.set('api_key', TMDB_API_KEY);
  url.searchParams.set('language', DEFAULT_LANG);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  });
  const res = await fetch(url.toString(), { signal });
  if (!res.ok) throw new Error(`TMDB ${res.status}`);
  return res.json();
}

export const img = (path, size = 'w500') =>
  path ? `${TMDB_IMG}/${size}${path}` : null;

export const backdrop = (path, size = 'w1280') =>
  path ? `${TMDB_IMG}/${size}${path}` : null;

export const titleOf = (item) => item?.title || item?.name || 'Sans titre';
export const typeOf = (item) => (item?.media_type === 'tv' ? 'tv' : 'movie');
export const yearOf = (item) => {
  const date = item?.release_date || item?.first_air_date;
  return date ? date.slice(0, 4) : '';
};
export const ratingOf = (item) =>
  item?.vote_average ? item.vote_average.toFixed(1).replace('.', ',') : null;

export const runtimeOf = (minutes) => {
  if (!minutes) return '';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h}h ${String(m).padStart(2, '0')}min` : `${m}min`;
};

export async function getGenres(mediaType = 'movie') {
  if (genreCache) return genreCache;
  const [movies, tv] = await Promise.all([
    tmdb('/genre/movie/list'),
    tmdb('/genre/tv/list'),
  ]);
  genreCache = { movie: movies.genres || [], tv: tv.genres || [] };
  return genreCache;
}

export const genreNames = (ids = [], genres = []) =>
  ids.map((id) => genres.find((g) => g.id === id)?.name).filter(Boolean);

export const getTrending = (timeWindow = 'week', page = 1) =>
  tmdb(`/trending/all/${timeWindow}`, { page });

export const getPopularMovies = (page = 1) =>
  tmdb('/movie/popular', { page, sort_by: 'popularity.desc' });

export const getPopularTV = (page = 1) =>
  tmdb('/tv/popular', { page, sort_by: 'popularity.desc' });

export const getNowPlaying = (page = 1) =>
  tmdb('/movie/now_playing', { page, region: 'FR' });

export const getTopRated = (type = 'movie', page = 1) =>
  tmdb(`/${type}/top_rated`, { page });

export const discover = (type, { page = 1, genre, sort = 'popularity.desc', year, vote = 0 } = {}) =>
  tmdb(`/discover/${type}`, {
    page,
    sort_by: sort,
    with_genres: genre || undefined,
    primary_release_year: type === 'movie' ? year : undefined,
    first_air_date_year: type === 'tv' ? year : undefined,
    'vote_average.gte': vote || undefined,
    vote_count: 40,
  });

export const getDetails = (type, id, append = '') =>
  tmdb(`/${type}/${id}`, append ? { append_to_response: append } : {});

export const getCollection = (id) => tmdb(`/collection/${id}`);

export const multiSearch = (query, page = 1) =>
  tmdb('/search/multi', { query, page, include_adult: false });

export const getTrailer = async (type, id) => {
  try {
    const data = await tmdb(`/${type}/${id}/videos`);
    const videos = data.results || [];
    return (
      videos.find((v) => v.site === 'YouTube' && v.type === 'Trailer' && v.official) ||
      videos.find((v) => v.site === 'YouTube' && v.type === 'Trailer') ||
      videos.find((v) => v.site === 'YouTube' && v.type === 'Teaser') ||
      null
    );
  } catch {
    return null;
  }
};
