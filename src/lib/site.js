/**
 * Chemins d'assets adaptés au lieu d'hébergement.
 *
 * Le build est fait avec `base: './'` : il doit fonctionner aussi bien à la
 * racine d'un domaine que sous https://user.github.io/<repo>/. Une URL absolue
 * « /avatars/x.webp » casserait donc le site de projet — d'où assetUrl().
 */
// Toutes les routes de premier niveau déclarées dans App.jsx — la suite
// `test:routes` vérifie qu'aucune ne manque : « /reprendre » y figurait pas, et
// sous une URL directe le site croyait alors entrer dans un dossier.
export const KNOWN_ROUTES = ['films', 'series', 'tv', 'sagas', 'recherche', 'ma-liste', 'title', 'watch', 'profils', 'extraits', 'plateforme', 'galerie', 'maj-galerie', 'reprendre'];

let cached = null;

/**
 * Préfixe du site (« /site-de-streaming/ » sur Pages, « / » à la racine d'un
 * domaine, « /mon-dossier/ » sur un serveur local ou une clé USB).
 *
 * La règle ne dépend plus de l'hébergeur : le premier segment du chemin est un
 * préfixe dès l'instant que ce n'est pas une route du site. Comme ça, une copie
 * téléchargée fonctionne posée où elle veut, et non seulement sur GitHub.
 */
export function assetBase() {
  if (cached) return cached;
  // Rendu serveur (node) : pas de window — le site est servi depuis la racine.
  if (typeof window === 'undefined' || !window.location) return '/';
  const seg = window.location.pathname.split('/').filter(Boolean);
  // « /mon-dossier/index.html » est un fichier, pas un préfixe : on l'ignore,
  // sinon le site chercherait ses assets sous /index.html/.
  if (seg.length && /\.html?$/i.test(seg[seg.length - 1])) seg.pop();
  cached = seg.length > 0 && !KNOWN_ROUTES.includes(seg[0]) ? `/${seg[0]}/` : '/';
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
