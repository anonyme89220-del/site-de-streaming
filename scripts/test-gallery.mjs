/* eslint-disable no-console */
/**
 * Tests de la galerie (logique d'import + écriture GitHub).
 *
 *   node scripts/test-gallery.mjs
 *   GH_TOKEN=github_pat_… node scripts/test-gallery.mjs   # ajoute l'aller-retour réel
 *
 * La partie « écriture réelle » pousse une image de test sur la branche servie
 * par Pages, relit le manifeste, puis TOUT retire : le dépôt est laissé dans son
 * état d'origine. Sans GH_TOKEN, ces tests sont déclarés comme non joués.
 */
import { readFile } from 'node:fs/promises';
import {
  chunk, commitFiles, fileToBase64, formatBytes, mergeManifest, readRepoFile, slugify, textToBase64,
} from '../src/lib/gallery.js';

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

console.log('\n【 Écriture réelle sur GitHub Pages 】');
const token = process.env.GH_TOKEN || '';
if (!token) {
  skip('aller-retour commit → relecture', 'GH_TOKEN absent (le test se joue avec GH_TOKEN=…)');
} else {
  const owner = 'anonyme89220-del';
  const repo = 'site-de-streaming';
  const branch = 'gh-pages';
  // On se sert d'un visuel déjà livré dans le dépôt : aucune image de test à maintenir.
  const bytes = await readFile(new URL('../public/logos/100-comedy.webp', import.meta.url)).catch(() => null);
  if (!bytes) {
    skip('aller-retour commit → relecture', 'visuel de test absent (public/logos/100-comedy.webp)');
  } else {
    const imgPath = 'images/_verif-galerie.webp';
    const manifestPath = 'data/gallery.json';
    const sha = await commitFiles({
      token, owner, repo, branch,
      message: 'test(galerie): aller-retour d’écriture',
      entries: [
        { path: imgPath, base64: Buffer.from(bytes).toString('base64') },
        { path: manifestPath, base64: textToBase64(JSON.stringify({ version: 1, updated: new Date().toISOString(), count: 1, items: [{ file: '_verif-galerie.webp', src: imgPath, name: 'Vérification', width: 640, height: 360, bytes: bytes.length, added: new Date().toISOString() }] }, null, 1)) },
      ],
    });
    check('commitFiles crée un commit sur la branche servie', typeof sha === 'string' && sha.length === 40, String(sha));
    const back = await readRepoFile({ token, owner, repo, branch, path: manifestPath });
    check('readRepoFile relit le manifeste écrit', !!back && JSON.parse(back).items[0].file === '_verif-galerie.webp', String(back).slice(0, 60));
    // Remise en état : manifeste vidé, image retirée.
    await commitFiles({ token, owner, repo, branch, message: 'test(galerie): remise en état du manifeste',
      entries: [{ path: manifestPath, base64: textToBase64('{\n "version": 1,\n "updated": "",\n "count": 0,\n "items": []\n}\n') }] });
    const removed = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${imgPath}?ref=${branch}`, {
      headers: { Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28', Accept: 'application/vnd.github+json' },
    }).then((r) => r.json());
    await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${imgPath}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'X-GitHub-Api-Version': '2022-11-28', Accept: 'application/vnd.github+json' },
      body: JSON.stringify({ message: 'test(galerie): retrait de l’image de vérification', sha: removed.sha, branch }),
    });
    const gone = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${imgPath}?ref=${branch}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
    });
    check('dépôt remis en état (image retirée)', gone.status === 404, `HTTP ${gone.status}`);
  }
}

console.log(`\n${pass} réussis, ${fail} échoués${skipped ? `, ${skipped} non joués` : ''}`);
process.exit(fail ? 1 : 0);
