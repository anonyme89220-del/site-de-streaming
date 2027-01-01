/* eslint-disable no-console */
/**
 * Rejoue la panne signalée sans réseau : GitHub répond « cache-control: private,
 * max-age=60 » sur la lecture de référence. Si cette lecture est resservie depuis
 * le cache, toute reprise repart du même parent périmé et le 422 « Update is not a
 * fast forward » se répète à l'identique — exactement ce que voyait l'utilisateur.
 *
 *   node scripts/test-gallery-offline.mjs
 *
 * Ce test ÉCHOUE contre le code qui ne force pas la fraîcheur de la lecture, et
 * réussit contre le code corrigé : c'est un test de régression, pas une maquette.
 */
import { commitFiles } from '../src/lib/gallery.js';

let pass = 0;
let fail = 0;
const check = (label, cond, extra = '') => {
  if (cond) { pass += 1; console.log(`  ✓ ${label}`); }
  else { fail += 1; console.log(`  ✗ ${label} ${extra}`); }
};

/** Un faux GitHub qui se comporte comme le vrai : réponses GET gardées 60 s. */
function makeFakeGitHub() {
  const store = { head: 'sha-head-0' };
  const commits = new Map();
  const cache = new Map();
  const seen = [];
  let n = 0;
  const id = (p) => `${p}-${(n += 1)}`;
  const json = (obj, status = 200) => ({ status, ok: status < 400, headers: new Headers({ 'retry-after': '1' }), json: async () => obj, text: async () => JSON.stringify(obj) });
  const getCached = (url, build) => {
    if (cache.has(url) && Date.now() - cache.get(url).t < 60000) return cache.get(url).res;
    const res = build();
    cache.set(url, { t: Date.now(), res });
    return res;
  };
  const fetch = async (raw, init = {}) => {
    const url = String(raw);
    const path = url.replace(/^https:\/\/api\.github\.com/, '');
    const method = (init.method || 'GET').toUpperCase();
    const payload = init.body ? JSON.parse(init.body) : null;
    seen.push({ method, path, cache: init.cache, body: payload });
    if (method === 'GET' && path.startsWith('/repos/o/r/git/ref/heads/')) {
      return getCached(url, () => json({ object: { sha: store.head } }));
    }
    if (method === 'GET' && path.startsWith('/repos/o/r/git/commits/')) {
      const sha = path.split('/').pop();
      return getCached(url, () => json({ sha, tree: { sha: `tree-of-${sha}` } }));
    }
    if (method === 'POST' && path === '/repos/o/r/git/blobs') return json({ sha: `blob-${Buffer.from(String(init.body)).length}` });
    if (method === 'POST' && path === '/repos/o/r/git/trees') return json({ sha: id('tree') });
    if (method === 'POST' && path === '/repos/o/r/git/commits') {
      const sha = id('commit');
      commits.set(sha, payload.parents);
      return json({ sha });
    }
    if (method === 'PATCH' && path.startsWith('/repos/o/r/git/refs/heads/')) {
      const parents = commits.get(payload.sha) || [];
      if (parents[0] !== store.head) {
        return { ...json({ message: 'Update is not a fast forward', documentation_url: 'x', status: '422' }, 422), ok: false };
      }
      store.head = payload.sha;
      return json({ ref: {} }, 200);
    }
    return json({ message: 'not found' }, 404);
  };
  return { fetch, store, seen, head: () => store.head };
}

const realFetch = globalThis.fetch;
const g = makeFakeGitHub();
globalThis.fetch = g.fetch;

const opts = { token: 't', owner: 'o', repo: 'r', branch: 'gh-pages' };
const notes = [];

try {
  console.log('【 Deux publications à la suite, avec un cache GET de 60 s comme GitHub 】');
  const first = await commitFiles({ ...opts, message: 'galerie: lot 1', entries: [{ path: 'images/a.webp', base64: 'YS8=' }], onNote: (m) => notes.push(m) });
  check('première publication acceptée', typeof first === 'string');
  const headAfterFirst = g.head();
  const second = await commitFiles({ ...opts, message: 'galerie: lot 2', entries: [{ path: 'images/b.webp', base64: 'Yg8=' }], onNote: (m) => notes.push(m), attempts: 5 });
  check('seconde publication acceptée malgré la branche qui a bougé', typeof second === 'string');
  check('la référence a bien avancé', g.head() === second, `${g.head()} vs ${second}`);
  check('le premier sommet a bien été dépassé', headAfterFirst !== g.head());
  const reads = g.seen.filter((x) => x.method === 'GET' && x.path.includes('/git/ref/heads/'));
  check('toute lecture est marquée no-store', reads.every((r) => r.cache === 'no-store'), JSON.stringify(reads.map((r) => r.cache)));
  check('toute lecture porte une URL unique (anti-cache)', reads.every((r) => /[?&]t=\d+/.test(r.path)), JSON.stringify(reads.map((r) => r.path)));
  const blobs = g.seen.filter((x) => x.method === 'POST' && x.path.endsWith('/git/blobs')).length;
  const lastBlob = g.seen.map((x, i) => (x.method === 'POST' && x.path.endsWith('/git/blobs') ? i : -1)).filter((i) => i >= 0).pop();
  const firstReadAfter = g.seen.findIndex((x, i) => i > lastBlob && x.method === 'GET' && x.path.includes('/git/ref/heads/'));
  check('la référence est relue APRÈS l’envoi des blobs (fenêtre minimale)', firstReadAfter > lastBlob, `blobs=${blobs}, read=${firstReadAfter}`);
  console.log(`     journal de reprise : ${notes.length ? notes.join(' / ') : 'aucune reprise nécessaire'}`);
} finally {
  globalThis.fetch = realFetch;
}

console.log(`\n${pass} réussis, ${fail} échoués`);
process.exit(fail ? 1 : 0);
