/* eslint-disable no-console */
/**
 * Tests de la galerie (logique d'import + écriture GitHub).
 *
 *   node scripts/test-gallery.mjs
 *   GH_TOKEN=github_pat_… node scripts/test-gallery.mjs   # ajoute l'aller-retour réel
 *
 * La partie « écriture réelle » crée une BRANCHE DE TEST à partir de celle servie
 * par Pages (gh-pages), y pousse, relit, puis supprime la branche : la branche
 * publiée n'est jamais touchée. C'est volontaire — écrire sur gh-pages pendant
 * qu'un visiteur publie sa galerie fait échouer son envoi (422 « not a fast
 * forward »). Sans GH_TOKEN, ces tests sont déclarés comme non joués.
 */
import { readFile } from 'node:fs/promises';
import {
  chunk, commitFiles, fileToBase64, formatBytes, mergeManifest, normalizeImageUrl, parseUrlList, readRepoFile,
  repoSize, slugify, textToBase64,
} from '../src/lib/gallery.js';
import { OWNER as OWNER_SITE } from './site.mjs';

let pass = 0;
let fail = 0;
let skipped = 0;
const check = (label, cond, extra = '') => {
  if (cond) { pass += 1; console.log(`  ✓ ${label}`); }
  else { fail += 1; console.log(`  ✗ ${label} ${extra}`); }
};
const skip = (label, why) => { skipped += 1; console.log(`  ○ ${label} — ${why}`); };

console.log('【 Galerie : logique d’import 】');
const taken = new Set();
check('slugify nettoie un nom d’écran français', slugify('Screenshot 2027-01-01 16.57.43.png', taken) === 'screenshot-2027-01-01-16-57-43');
check('slugify garde les accents hors du nom', slugify('Château en hiver.jpg', taken) === 'chateau-en-hiver');
check('slugify déduplique sans écraser', slugify('château-en-hiver.png', taken) === 'chateau-en-hiver-2');
check('chunk découpe', JSON.stringify(chunk([1, 2, 3, 4, 5], 2)) === '[[1,2],[3,4],[5]]');
check('formatBytes', formatBytes(900) === '900 o' && formatBytes(1536) === '2 Ko' && formatBytes(3145728) === '3.0 Mo',
  `${formatBytes(900)} | ${formatBytes(1536)} | ${formatBytes(3145728)}`);

const merged = mergeManifest(
  { items: [{ file: 'ancienne.webp', name: 'Ancienne' }, { file: 'alpha.webp', name: 'A' , added: '2026-12-01T00:00:00.000Z' }] },
  [{ file: 'alpha.webp', name: 'A neuve', added: '2027-01-02T00:00:00.000Z' }],
);
check('mergeManifest : remplace une image du même nom', merged.count === 2 && merged.items.find((i) => i.file === 'alpha.webp').name === 'A neuve');
check('mergeManifest : les plus récentes en tête', merged.items[0].file === 'alpha.webp', JSON.stringify(merged.items.map((i) => i.file)));
check('mergeManifest : une entrée sans date finit dernière', merged.items[merged.items.length - 1].file === 'ancienne.webp');
check('mergeManifest : le compte suit les entrées', merged.count === merged.items.length);

const bin = await fileToBase64(new Blob([new Uint8Array([1, 2, 3, 250])]));
check('fileToBase64 code les octets hauts', bin === 'AQID+g==', bin);
check('textToBase64 code l’UTF-8', textToBase64('é') === 'w6k=' && textToBase64('À l’eau') === 'w4AgbOKAmWVhdQ==', textToBase64('é'));

console.log('\n【 Liens externes et budget de dépôt 】');
check('Drive : lien de partage → image directe', normalizeImageUrl('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrSt/view?usp=sharing')
  === 'https://drive.google.com/thumbnail?id=1AbCdEfGhIjKlMnOpQrSt&sz=w1600', String(normalizeImageUrl('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrSt/view')));
check('Dropbox : ?dl=0 → ?raw=1', normalizeImageUrl('https://www.dropbox.com/s/abc123def456/photo.jpg?dl=0')
  === 'https://www.dropbox.com/s/abc123def456/photo.jpg?raw=1', String(normalizeImageUrl('https://www.dropbox.com/s/abc123def456/photo.jpg?dl=0')));
check('GitHub : /blob/ → raw.githubusercontent', normalizeImageUrl('https://github.com/foo/bar/blob/main/img/a.png')
  === 'https://raw.githubusercontent.com/foo/bar/main/img/a.png');
check('les liens non-http sont écartés', normalizeImageUrl('toto') === null && normalizeImageUrl('ftp://x/y.png') === null && normalizeImageUrl('') === null);
const urls = parseUrlList('https://a.fr/1.png, https://b.fr/ma-photo.jpg\ntexte sans lien', new Set());
check('parseUrlList : deux liens retenus sur trois lignes', urls.length === 2, JSON.stringify(urls.map((u) => u.name)));
check('parseUrlList : nom lisible et drapeau externe', urls[1].name === 'ma-photo' && urls[1].remote === true);
check('les liens n’ajoutent aucun octet au dépôt', urls.every((u) => !u.bytes));

console.log('\n【 Écriture réelle sur GitHub Pages 】');
const token = process.env.GH_TOKEN || '';
if (!token) {
  skip('aller-retour commit → relecture', 'GH_TOKEN absent (le test se joue avec GH_TOKEN=…)');
} else {
  const owner = OWNER_SITE;
  const repo = 'site-de-streaming';
  const api = `https://api.github.com/repos/${owner}/${repo}`;
  const hdr = (json) => ({
    Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28',
    ...(json ? { 'Content-Type': 'application/json' } : {}),
  });
  // Branche jetable, à partir de celle qui est servie : gh-pages reste intacte.
  const branch = 'orion-test-galerie';
  const baseRef = await fetch(`${api}/git/ref/heads/gh-pages`, { headers: hdr() }).then((r) => r.json());
  const created = await fetch(`${api}/git/refs`, {
    method: 'POST', headers: hdr(true),
    body: JSON.stringify({ ref: `refs/heads/${branch}`, sha: baseRef.object.sha }),
  });
  check('branche de test créée depuis la branche servie', created.status === 201, `HTTP ${created.status}`);
  // On se sert d'un visuel déjà livré dans le dépôt : aucune image de test à maintenir.
  const bytes = await readFile(new URL('../public/logos/100-comedy.webp', import.meta.url)).catch(() => null);
  if (!bytes) {
    skip('aller-retour commit → relecture', 'visuel de test absent (public/logos/100-comedy.webp)');
  } else {
    const imgPath = 'images/_verif-galerie.webp';
    const manifestPath = 'data/gallery.json';
    const size = await repoSize({ token, owner, repo });
    check('repoSize annonce la taille réelle du dépôt', size.mb > 0 && size.mb < 5120, `${size.mb.toFixed(1)} Mo`);
    console.log(`     dépôt : ${size.mb.toFixed(1)} Mo · alerte à ${size.limitWarn} Mo · blocage à ${size.hardLimit} Mo`);
    const sha = await commitFiles({
      token, owner, repo, branch,
      message: 'test(galerie): aller-retour d’écriture',
      entries: [
        { path: imgPath, base64: Buffer.from(bytes).toString('base64') },
        { path: manifestPath, base64: textToBase64(JSON.stringify({ version: 1, updated: new Date().toISOString(), count: 1, items: [{ file: '_verif-galerie.webp', src: imgPath, name: 'Vérification', width: 640, height: 360, bytes: bytes.length, added: new Date().toISOString() }] }, null, 1)) },
      ],
    });
    check('commitFiles crée un commit sur la branche cible', typeof sha === 'string' && sha.length === 40, String(sha));
    const back = await readRepoFile({ token, owner, repo, branch, path: manifestPath });
    check('readRepoFile relit le manifeste écrit', !!back && JSON.parse(back).items[0].file === '_verif-galerie.webp', String(back).slice(0, 60));

    // Course réelle : deux publications simultanées sur la même branche. Sans
    // reprise sur « not a fast forward », l'une des deux finit en 422.
    const both = await Promise.all([
      commitFiles({ token, owner, repo, branch, message: 'test(galerie): course A',
        entries: [{ path: 'images/_course-a.txt', base64: textToBase64('A') }] }),
      commitFiles({ token, owner, repo, branch, message: 'test(galerie): course B',
        entries: [{ path: 'images/_course-b.txt', base64: textToBase64('B') }] }),
    ]);
    check('deux envois simultanés aboutissent tous les deux', both.every((s) => typeof s === 'string' && s.length === 40), JSON.stringify(both));
    const tree = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
    }).then((r) => r.json());
    const paths = new Set((tree.tree || []).map((x) => x.path));
    check('les deux fichiers concurrents sont bien présentes', paths.has('images/_course-a.txt') && paths.has('images/_course-b.txt'),
      [...paths].filter((p) => p.startsWith('images/_')).join(','));
    // (les fichiers n'ont pas à être retirés un à un : la branche de test tombe entière)
    // Remise en état : manifeste vidé, image retirée.
    const dropped = await fetch(`${api}/git/refs/heads/${branch}`, { method: 'DELETE', headers: hdr() });
    check('branche de test supprimée', dropped.status === 204, `HTTP ${dropped.status}`);
    const served = await fetch(`${api}/git/ref/heads/gh-pages`, { headers: hdr() }).then((r) => r.json());
    check('la branche servie est restée intacte', served.object && served.object.sha === baseRef.object.sha,
      `${served.object && served.object.sha.slice(0, 7)} au lieu de ${baseRef.object.sha.slice(0, 7)}`);
  }
}

console.log(`\n${pass} réussis, ${fail} échoués${skipped ? `, ${skipped} non joués` : ''}`);
process.exit(fail ? 1 : 0);
