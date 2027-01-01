/**
 * Galerie privée → publique : préparation des images et écriture dans le dépôt.
 *
 * Pourquoi tout cela se passe dans le navigateur : ORION est un site statique
 * (GitHub Pages), il n'y a aucun serveur à qui confier un fichier. La seule
 * écriture possible depuis une page web est donc l'API REST de GitHub, avec un
 * jeton saisi par le propriétaire du dépôt.
 *
 * Deux points à garder en tête (ils sont rappelés à l'écran) :
 *   1. Le mot de passe de la page est cosmétique : le code du site est public,
 *      n'importe qui peut lire la vérification et la contourner. Ce qui protège
 *      réellement, c'est le jeton — jamais enregistré, jamais embarqué dans le
 *      build, scope « Contents » sur un seul dépôt, révocable.
 *   2. Les fichiers sont poussés sur la branche servie par Pages (gh-pages) :
 *      ils sont publics immédiatement, sans reconstruction du site.
 */

const API = 'https://api.github.com';

/** Nom de fichier sûr, en français : accents retirés, tout le reste en tirets. */
export function slugify(name, taken = new Set()) {
  const base = String(name || 'image')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'image';
  let slug = base;
  let n = 2;
  while (taken.has(slug)) {
    slug = `${base}-${n}`;
    n += 1;
  }
  taken.add(slug);
  return slug;
}

export function chunk(list, size) {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

export function formatBytes(n) {
  const v = Number(n) || 0;
  if (v < 1024) return `${v} o`;
  if (v < 1024 * 1024) return `${(v / 1024).toFixed(0)} Ko`;
  return `${(v / 1024 / 1024).toFixed(1)} Mo`;
}

/** fusion de manifestes : les nouvelles images passent devant, les existantes survivent. */
export function mergeManifest(existing, added) {
  const byFile = new Map();
  (existing?.items || []).forEach((it) => it?.file && byFile.set(it.file, it));
  added.forEach((it) => it?.file && byFile.set(it.file, it));
  // Une entrée sans date (manifeste ancien, écrit à la main) compte comme la plus ancienne.
  const stamp = (it) => {
    const t = Date.parse(it?.added || '');
    return Number.isNaN(t) ? -1 : t;
  };
  const items = [...byFile.values()].sort((a, b) => stamp(b) - stamp(a));
  return { version: 1, updated: new Date().toISOString(), count: items.length, items };
}

/** tableau → base64 sans faire exploser la pile (btoa refuse les chaînes géantes d'un coup). */
function bytesToBase64(bytes) {
  let binary = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

export async function fileToBase64(blob) {
  return bytesToBase64(new Uint8Array(await blob.arrayBuffer()));
}

/** Texte UTF-8 → base64 (pour le manifeste JSON). */
export function textToBase64(text) {
  return bytesToBase64(new TextEncoder().encode(String(text)));
}

/**
 * Redimensionne et recomprime une image dans le navigateur.
 * Sans ça, 1340 PNG d'écran pèseraient plusieurs centaines de Mo dans le dépôt ;
 * en WebP à 720 px de côté max, on tient généralement sous 60 Ko pièce.
 */
export async function encodeImage(file, { maxSide = 720, quality = 0.82 } = {}) {
  if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') {
    throw new Error('Ce navigateur ne sait pas retraiter les images.');
  }
  const bitmap = await createImageBitmap(file);
  const side = Math.max(bitmap.width, bitmap.height);
  const scale = side > maxSide ? maxSide / side : 1;
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close?.();
  const toBlob = (type) => new Promise((resolve) => canvas.toBlob((b) => resolve(b), type, quality));
  let blob = await toBlob('image/webp');
  let ext = 'webp';
  if (!blob) {
    blob = await toBlob('image/jpeg');
    ext = 'jpg';
  }
  if (!blob) throw new Error(`Encodage impossible pour « ${file.name} ».`);
  return { blob, width: w, height: h, ext };
}

async function gh(token, path, options = {}) {
  const res = await fetch(`${API}${path}`, {
    // GitHub répond « cache-control: private, max-age=60 » sur ses GET : sans ceci,
    // la relecture de la référence après un 422 ressert la même valeur périmée et la
    // reprise échoue identiquement — le « Update is not a fast forward » persiste.
    cache: 'no-store',
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  });
  if (res.status === 401) throw new Error('Jeton refusé par GitHub (401) — il est peut-être révoqué.');
  if (res.status === 403 || res.status === 429) {
    const wait = Number(res.headers.get('retry-after')) || 8;
    const err = new Error(`Limite de requêtes GitHub atteinte (${res.status}) — patience de ${wait} s.`);
    err.retryable = true;
    err.wait = wait * 1000;
    throw err;
  }
  if (res.status === 404) throw new Error(`Introuvable (404) : ${path} — vérifiez dépôt, branche et droits du jeton.`);
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    const err = new Error(`GitHub a répondu ${res.status} sur ${path} ${text.slice(0, 200)}`);
    err.status = res.status;
    err.body = text;
    throw err;
  }
  return res.status === 204 ? null : res.json();
}

/** Un envoi peut buter sur la limite secondaire de GitHub : on réessaie, une fois, en attendant. */
async function withRetry(fn, attempts = 3) {
  let delay = 1500;
  for (let i = 0; i < attempts; i += 1) {
    try {
      return await fn();
    } catch (err) {
      if (!err.retryable || i === attempts - 1) throw err;
      await new Promise((r) => setTimeout(r, err.wait || delay));
      delay *= 2;
    }
  }
  return null;
}

/** Petit pool : assez pour rester rapide, pas assez pour déclencher les limites de GitHub. */
async function mapPool(items, limit, worker, onEach) {
  const out = new Array(items.length);
  let i = 0;
  let done = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) || 1 }, async () => {
    for (;;) {
      const k = i;
      i += 1;
      if (k >= items.length) return;
      out[k] = await worker(items[k], k);
      done += 1;
      onEach?.(done, k);
    }
  });
  await Promise.all(runners);
  return out;
}

/**
 * Publie des fichiers sur une branche en un seul commit par lot :
 * blobs → arbre (base = commit courant) → commit → mise à jour de la référence.
 * entries : [{ path, base64 }]
 *
 * La branche peut bouger pendant l'envoi — un autre onglet, une publication
 * parallèle, un déploiement. GitHub refuse alors la mise à jour (« Update is not a
 * fast forward », 422). On ne jette pas le travail : les blobs sont déjà en ligne
 * et sont gardés en mémoire, on relit la référence et on reconstruit le commit
 * par-dessus le nouveau sommet, jusqu'à 4 tentatives.
 */
export async function commitFiles({ token, owner, repo, branch, message, entries, onProgress, onNote, attempts = 8 }) {
  if (!entries.length) return null;
  const blobShas = new Map();
  let lastErr = null;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      // Les blobs d'abord : c'est la partie longue (des secondes pour un lot). La
      // référence n'est lue qu'à la dernière minute, juste avant de la poser, pour
      // que la fenêtre où quelqu'un d'autre peut publier soit la plus courte possible.
      const trees = await mapPool(entries, 3, async (e) => {
        let sha = blobShas.get(e.path);
        if (!sha) {
          const blob = await withRetry(() => gh(token, `/repos/${owner}/${repo}/git/blobs`, {
            method: 'POST',
            body: JSON.stringify({ content: e.base64, encoding: 'base64' }),
          }));
          sha = blob.sha;
          blobShas.set(e.path, sha);
        }
        return { path: e.path, mode: '100644', type: 'blob', sha };
      }, (done) => onProgress?.({ phase: 'envoi', done, total: entries.length }));
      // Le ?t= est là pour rendre l'URL unique : même si un cache (navigateur,
      // mandataire, service worker) s'accrochait à cache-control: max-age=60, la
      // lecture revient fraîche et la reprise a une chance d'aboutir.
      const ref = await withRetry(() => gh(token, `/repos/${owner}/${repo}/git/ref/heads/${branch}?t=${Date.now()}`));
      const parentSha = ref.object.sha;
      const parent = await withRetry(() => gh(token, `/repos/${owner}/${repo}/git/commits/${parentSha}`));
      const tree = await withRetry(() => gh(token, `/repos/${owner}/${repo}/git/trees`, {
        method: 'POST',
        body: JSON.stringify({ base_tree: parent.tree.sha, tree: trees }),
      }));
      const commit = await withRetry(() => gh(token, `/repos/${owner}/${repo}/git/commits`, {
        method: 'POST',
        body: JSON.stringify({ message, tree: tree.sha, parents: [parentSha] }),
      }));
      try {
        await withRetry(() => gh(token, `/repos/${owner}/${repo}/git/refs/heads/${branch}`, {
          method: 'PATCH',
          body: JSON.stringify({ sha: commit.sha }),
        }));
      } catch (err) {
        // C'est cette étape-là qui craque quand la branche bouge sous nos pieds :
        // on marque l'erreur pour la distinguer d'un vrai refus (droits, branche protégée).
        err.refUpdate = true;
        throw err;
      }
      if (attempt > 1) onNote?.(`Publié après reprise (tentative ${attempt}/${attempts}).`);
      return commit.sha;
    } catch (err) {
      lastErr = err;
      // GitHub répond soit « Update is not a fast forward » (parent périmé), soit
      // « Reference cannot be updated » (le commit vient à peine d'être créé), soit un
      // 5xx passager. Les trois se règlent en relisant la référence et en rebâtissant.
      const refRejected = err.refUpdate
        && (err.status === 422 || err.status === 409 || (err.status >= 500 && err.status < 600));
      if (!refRejected || attempt === attempts) throw err;
      onNote?.(`La branche a bougé pendant l’envoi (sommet ${String(err.headSha || 'inconnu').slice(0, 7)}). Reprise ${attempt}/${attempts - 1}…`);
      await new Promise((r) => setTimeout(r, 400 * attempt));
    }
  }
  throw lastErr;
}

/** Lit un fichier déjà présent sur la branche (ici : le manifeste de la galerie). */
export async function readRepoFile({ token, owner, repo, branch, path }) {
  try {
    const data = await withRetry(() => gh(token, `/repos/${owner}/${repo}/contents/${encodeURIComponent(path).replace(/%2F/g, '/')}?ref=${encodeURIComponent(branch)}`));
    if (!data?.content) return null;
    const bin = atob(String(data.content).replace(/\s/g, ''));
    return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  } catch (err) {
    if (String(err.message).includes('404')) return null;
    throw err;
  }
}

/** Taille annoncée par GitHub pour le dépôt (Ko → Mo), pour le budget d'envoi. */
export async function repoSize({ token, owner, repo }) {
  const d = await gh(token, `/repos/${owner}/${repo}`);
  return { mb: (Number(d?.size) || 0) / 1024, limitWarn: 1024, hardLimit: 5120 };
}

/** Un lien de partage devient un lien d'image directe (Drive, Dropbox, GitHub). */
export function normalizeImageUrl(raw) {
  const u = String(raw || '').trim();
  if (!/^https?:\/\//i.test(u)) return null;
  if (u.includes('drive.google.')) {
    // Les identifiants Drive font 20 caractères et plus : rien d'autre dans l'URL n'atteint cette taille.
    const id = (u.match(/[-\w]{20,}/g) || []).sort((a, b) => b.length - a.length)[0];
    if (id) return `https://drive.google.com/thumbnail?id=${id}&sz=w1600`;
  }
  if (u.includes('dropbox.com')) {
    const base = u.replace(/[?&](dl=0|dl=1|raw=1)/g, '').replace(/[?&]$/, '');
    return `${base}${base.includes('?') ? '&' : '?'}raw=1`;
  }
  if (u.includes('github.com') && u.includes('/blob/')) {
    return u.replace('github.com', 'raw.githubusercontent.com').replace('/blob/', '/');
  }
  return u;
}

/** Liste de liens (un par ligne, ou séparés par virgule/point-virgule) → entrées de galerie. */
export function parseUrlList(text, taken = new Set()) {
  return String(text || '')
    .split(/[\n,;\s]+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const url = normalizeImageUrl(line);
      if (!url) return null;
      const leaf = decodeURIComponent(url.split('?')[0].split('/').filter(Boolean).pop() || '').replace(/\.[a-z0-9]+$/i, '');
      return { remote: true, src: url, name: leaf || 'image externe', file: slugify(leaf || url, taken) };
    })
    .filter(Boolean);
}

/** SHA-256 hexadécimal, pour la vérification du mot de passe de la page. */
export async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(text)));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
