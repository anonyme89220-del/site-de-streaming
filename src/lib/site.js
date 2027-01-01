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
// Un avatar peut désormais venir de trois endroits : la banque Netflix (UUID),
// le dépôt lui-même (« images/mon-fichier.webp », publié depuis /maj-galerie),
// ou une adresse absolue. Sans cette ouverture, toute image publiée retombait
// silencieusement sur les initiales du profil.
const ASSET_PATH_RE = /^[\w.-]+(?:\/[\w .-]+)*\.(?:webp|png|jpe?g|gif|avif)$/i;

export function avatarSrc(value) {
  if (typeof value !== 'string' || !value) return null;
  const v = value.trim();
  if (/^https?:\/\//i.test(v)) return v;
  if (isAvatarId(v)) return assetUrl(`avatars/${v}.webp`);
  if (ASSET_PATH_RE.test(v) && !v.includes('..')) return assetUrl(v);
  return null;
}

/** Valeur d'avatar acceptée par les profils : identifiant Netflix, chemin ou URL. */
export function isAvatarValue(value) {
  return avatarSrc(value) !== null;
}
