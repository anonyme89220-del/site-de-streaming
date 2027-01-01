/* eslint-disable no-console */
/**
 * Écrit « platform » et « franchise » dans le manifeste publié, image par image.
 *
 * Une seule fois utile : après ça, chaque fichier porte son classement, et les
 * ajouts suivants sont déduits par src/data/franchises.js (puis corrigeables
 * depuis /maj-galerie). Le classement est décidé à partir de la table
 * scripts/table-franchises.mjs, indexée sur l'ORDRE ACTUEL du manifeste —
 * c'est pour quoi on écrit sans réordonner ni refusionner la liste.
 *
 *   GITHUB_TOKEN=ghp_… node scripts/galerie-classer.mjs [--sec]
 *
 * --sec : affiche sans écrire.
 */
import { commitFiles } from '../src/lib/gallery.js';
import { TABLE, appliquerParIndex } from './table-franchises.mjs';

const SEC = process.argv.includes('--sec');
const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';
if (!token) throw new Error('GITHUB_TOKEN requis (jeton en ligne de commande, jamais en fichier).');

const { GALLERY } = await import('../src/config.js');
const { owner, repo, branch, manifest } = GALLERY;
const url = `https://api.github.com/repos/${owner}/${repo}/contents/${manifest}?ref=${branch}`;

const rep = await fetch(url, { headers: { Authorization: `Bearer ${token}`, 'User-Agent': 'orion-classer', 'cache-control': 'no-store' } });
if (!rep.ok) throw new Error(`lecture du manifeste : HTTP ${rep.status}`);
const json = await rep.json();
const avant = JSON.parse(Buffer.from(json.content, 'base64').toString('utf8'));

const attendus = Math.max(...TABLE.flatMap(([, , idx]) => idx));
if (avant.items.length <= attendus) {
  throw new Error(`manifeste de ${avant.items.length} entrées : la table suppose au moins ${attendus + 1} fichiers dans le même ordre. Ne pas classer à l'aveugle.`);
}

const apres = appliquerParIndex(avant.items);
const classes = apres.filter((it) => it.platform).length;
const parPlateforme = new Map();
for (const it of apres) if (it.platform) parPlateforme.set(it.platform, (parPlateforme.get(it.platform) || 0) + 1);

console.log(`${avant.count} entrée(s) lue(s) · ${classes} classées · ${apres.length - classes} sans plateforme`);
console.log([...parPlateforme.entries()].sort((a, b) => b[1] - a[1]).map(([p, n]) => `${p} ${n}`).join(' · '));

if (SEC) { console.log('\n--sec : rien n’est écrit.'); void url; process.exit(0); }

const futur = { ...avant, updated: new Date().toISOString(), count: apres.length, items: apres };
const base64 = Buffer.from(JSON.stringify(futur, null, 1), 'utf8').toString('base64');
const sha = await commitFiles({
  token, owner, repo, branch,
  message: `galerie: classement des images (${classes}/${apres.length} sur une plateforme)`,
  entries: [{ path: manifest, base64 }],
  onNote: (l) => console.log('  ', l),
});
console.log(`\n✓ commit ${String(sha).slice(0, 7)} · ${manifest} avec ${apres.length} entrées classées`);
