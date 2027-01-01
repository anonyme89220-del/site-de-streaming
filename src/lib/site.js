/**
 * Chemins d'assets adaptés au lieu d'hébergement.
 *
 * Le build est fait avec `base: './'` : il doit fonctionner aussi bien à la
 * racine d'un domaine que sous https://user.github.io/<repo>/. Une URL absolue
 * « /avatars/x.webp » casserait donc le site de projet — d'où assetUrl().
 */
export const KNOWN_ROUTES = ['films', 'series', 'tv', 'sagas', 'recherche', 'ma-liste', 'title', 'watch', 'profils', 'extraits', 'plateforme', 'galerie', 'maj-galerie'];

let cached = null;

/** Préfixe du site (« /site-de-streaming/ » sur Pages, « / » sinon). */
export function assetBase() {
  if (cached) return cached;
  // Rendu serveur (node) : pas de window — le site est servi depuis la racine.
  if (typeof window === 'undefined' || !window.location) return '/';
  const seg = window.location.pathname.split('/').filter(Boolean);
  const onProjectPage = window.location.hostname.endsWith('github.io') && seg.length > 0 && !KNOWN_ROUTES.includes(seg[0]);
  cached = onProjectPage ? `/${seg[0]}/` : '/';
  return cached;
}

export function assetUrl(path) {
  return assetBase() + String(path || '').replace(/^\/+/, '');
}

/** Un identifiant d'avatar Netflix a toujours la forme d'un UUID. */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isAvatarId(id) {
  return typeof id === 'string' && UUID_RE.test(id);
}
export function avatarSrc(id) {
  return isAvatarId(id) ? assetUrl(`avatars/${id}.webp`) : null;
}
