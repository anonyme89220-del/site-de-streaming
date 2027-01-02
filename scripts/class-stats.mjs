/* eslint-disable no-console */
/**
 * Analyse du dictionnaire franchise → plateforme contre les noms réellement
 * publiés dans la galerie, et réduction du dictionnaire à ces seuls noms.
 *
 *   node scripts/class-stats.mjs               rapport
 *   node scripts/class-stats.mjs --ecrire      réécrit src/data/franchises.js
 *
 * Pourquoi réduire : un dictionnaire écrit à la main contient forcément des
 * noms devinés. Or un prénom courant deviné (« Max », « Keith », « Lucy ») ferait
 * attribuer une plateforme à une image sans rapport. On ne conserve que les noms
 * qui retrouvent réellement un fichier publié — et on signale les collisions.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { classifier, normaliser, PLATEFORMES, FRANCHISES } from '../src/data/franchises.js';
import { SITE_URL } from './site.mjs';

/** Clé stable : « Luffy 3 » et « luffy » comptent comme le même personnage. */
export function cle(valeur) {
  return normaliser(valeur).replace(/\s+\d+$/, '');
}

const ECRITURE = process.argv.includes('--ecrire');
const source = process.argv.find((a) => a.startsWith('--manifeste='))?.split('=')[1] || '/tmp/gal.json';

let manifeste;
try {
  manifeste = JSON.parse(await readFile(source, 'utf8'));
} catch {
  const url = new URL('data/gallery.json', SITE_URL).href;
  manifeste = await (await fetch(`${url}?x=${Date.now()}`, { cache: 'no-store' })).json();
}

const noms = manifeste.items.map((it) => it.name || it.file);
const clesPubliees = new Map();
for (const n of noms) {
  const c = cle(n);
  if (c && !clesPubliees.has(c)) clesPubliees.set(c, n);
}

/** Le même nom rangé dans deux franchises par le dictionnaire = faux garanti. */
const attribues = new Map();
const collisions = [];
for (const f of FRANCHISES) {
  for (const p of f.pers) {
    const c = cle(p);
    if (!c) continue;
    if (attribues.has(c) && attribues.get(c) !== f.nom && clesPubliees.has(c)) {
      collisions.push(`  « ${clesPubliees.get(c)} » : ${attribues.get(c)} VS ${f.nom} → ${attribues.get(c)} gagne`);
    }
    if (!attribues.has(c)) attribues.set(c, f.nom);
  }
}

const parPlateforme = new Map();
const parFranchise = new Map();
const inconnus = [];
let touches = 0;
for (const n of noms) {
  const r = classifier(n);
  if (r) {
    touches += 1;
    parPlateforme.set(r.plateforme, (parPlateforme.get(r.plateforme) || 0) + 1);
    parFranchise.set(r.franchise, (parFranchise.get(r.franchise) || 0) + 1);
  } else if (!inconnus.includes(n)) {
    inconnus.push(n);
  }
}

console.log(`manifeste : ${source} · ${noms.length} images`);
console.log(`classées automatiquement : ${touches} (${Math.round((touches / noms.length) * 100)} %)`);
console.log('par plateforme : ' + [...parPlateforme.entries()].sort((a, b) => b[1] - a[1])
  .map(([p, n]) => `${PLATEFORMES[p] || p} ${n}`).join(' · '));
console.log(`franchises touchées : ${parFranchise.size}`);
if (collisions.length) console.log(`\ncollisions :\n${[...new Set(collisions)].slice(0, 30).join('\n')}`);

const parFranchiseTriees = [...parFranchise.entries()].sort((a, b) => b[1] - a[1]);
console.log('\nfranchises : ' + parFranchiseTriees.map(([f, n]) => `${f} (${n})`).join(', ').slice(0, 1800));

console.log(`\nnoms non classés (${inconnus.length}) :\n${inconnus.join(', ')}`);

if (ECRITURE) {
  const chemin = new URL('../src/data/franchises.js', import.meta.url);
  const fichier = await readFile(chemin, 'utf8');
  const debut = fichier.indexOf('export const FRANCHISES = [');
  const fin = fichier.indexOf('\n];', debut);
  if (debut < 0 || fin < 0) throw new Error('bloc FRANCHISES introuvable');
  const net = FRANCHISES.map((f) => ({
    nom: f.nom,
    plateforme: f.plateforme,
    pers: [...new Set(f.pers.map(cle))].filter((c) => clesPubliees.has(c)),
  })).filter((f) => f.pers.length);
  const corps = net.map((f) =>
    `  { nom: ${JSON.stringify(f.nom)}, plateforme: '${f.plateforme}', pers: [${f.pers.map((p) => `'${p}'`).join(', ')}] },`).join('\n');
  await writeFile(chemin, `${fichier.slice(0, debut)}export const FRANCHISES = [\n${corps}\n];${fichier.slice(fin + 3)}`, 'utf8');
  console.log(`\ndictionnaire réduit : ${net.length} franchises, ${net.reduce((n, f) => n + f.pers.length, 0)} noms réels`);
}
