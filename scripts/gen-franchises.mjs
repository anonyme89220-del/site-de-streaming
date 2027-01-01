/* eslint-disable no-console */
/**
 * Génère src/data/franchises.js à partir du manifeste réellement publié.
 *
 * Les fichiers du propriétaire arrivent par lots : les fichiers d'une même
 * franchise se suivent dans le manifeste. On classe donc par index, ce qui
 * lève les homonymes impossibles à trancher par le nom seul — « Rex » est un
 * clone stormtrooper (Star Wars) vers 190 mais un chien (Toy Story) ailleurs,
 * « Thanos » est un joueur de Squid Game S3 vers 538, pas un personnage MCU,
 * « Annie » est une fille de The Boys dans le dernier lot.
 *
 *   node scripts/gen-franchises.mjs [--manifeste=/tmp/gal.json]
 *
 * Le dictionnaire produit ne contient que des noms qui existent dans la
 * galerie : rien de deviné, donc aucune plateforme attribuée à une image
 * sans rapport.
 */
import { readFile, writeFile } from 'node:fs/promises';

/** Même normalisation que dans l'app (le dictionnaire généré doit coller). */
function normaliser(valeur) {
  return String(valeur ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’`]/g, '')
    .replace(/[_-]+/g, ' ')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const source = process.argv.find((a) => a.startsWith('--manifeste='))?.split('=')[1] || '/tmp/gal.json';
const manifeste = JSON.parse(await readFile(source, 'utf8'));
const noms = manifeste.items.map((it) => it.name || it.file);

import { TABLE } from './table-franchises.mjs';

const affectes = new Map();
const chevauchements = [];
for (const [franchise, plateforme, idx] of TABLE) {
  for (const i of idx) {
    if (i < 0 || i >= noms.length) throw new Error(`index hors plage : ${i}`);
    if (affectes.has(i) && affectes.get(i) !== franchise) {
      chevauchements.push(`  ${i} « ${noms[i]} » : ${affectes.get(i)} VS ${franchise}`);
    }
    if (!affectes.has(i)) affectes.set(i, franchise);
  }
}

const libres = noms.map((n, i) => (affectes.has(i) ? null : `${i}:${n}`)).filter(Boolean);
const parFranchise = new Map();
for (const [franchise, plateforme, idx] of TABLE) {
  const nomsF = [...new Set(idx.map((i) => noms[i]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
  const cle = new Map();
  for (const n of nomsF) {
    const c = normaliser(n).replace(/\s+\d+$/, '');
    if (!c) continue;
    if (!cle.has(c)) cle.set(c, n);
  }
  parFranchise.set(franchise, { plateforme, pers: [...cle.keys()].sort() });
}

const classes = [...parFranchise.entries()].filter(([, v]) => v.pers.length);
const sauts = affectes.size;

if (chevauchements.length) console.log('CHEVAUCHEMENTS :\n' + chevauchements.join('\n'));
console.log(`index classés : ${sauts} / ${noms.length}`);
console.log(`restent libres : ${libres.length}`);
if (libres.length) console.log('  ' + libres.join(', '));

const entrees = classes.map(([f, v]) =>
  `  { nom: ${JSON.stringify(f)}, plateforme: '${v.plateforme}',\n    pers: [${v.pers.map((p) => JSON.stringify(p)).join(', ')}] },`).join('\n');

const corps = `/**
 * Rattachement des images publiées à une franchise, puis à une plateforme.
 *
 * FICHIER GÉNÉRÉ — ne pas éditer à la main : \`node scripts/gen-franchises.mjs\`
 * le reconstruit à partir du manifeste réellement publié (scripts/gen-franchises.mjs
 * contient la table franchise → index des fichiers).
 *
 * Deux conséquences à garder en tête :
 *  - \`pers\` ne contient QUE des noms de fichiers existant dans la galerie, donc
 *    aucune plateforme ne sera attribuée par un nom deviné ;
 *  - un nom absent d'ici retombe sur « À classer » dans le sélecteur, et se
 *    rattache à la main depuis /maj-galerie (l'écriture du manifeste gagne).
 */

/** Mêmes slugs que data/platforms.json, pour réutiliser logos et teintes. */
export const PLATEFORMES = {
  netflix: 'Netflix',
  'prime-video': 'Prime Video',
  disneyplus: 'Disney+',
  max: 'Max',
  'apple-tv': 'Apple TV+',
  paramount: 'Paramount+',
  crunchyroll: 'Crunchyroll',
  canalplus: 'Canal+',
  adn: 'ADN',
  m6plus: 'M6+',
};

export const FRANCHISES = [
${entrees}
];

/** minuscules, sans accents, sans ponctuation. */
export function normaliser(valeur) {
  return String(valeur ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\\u0300-\\u036f]/g, '')
    .replace(/['’\`]/g, '')
    .replace(/[_-]+/g, ' ')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\\s+/g, ' ')
    .trim();
}

/** Clé de comparaison : « Luffy 3 » et « luffy » désignent le même personnage. */
export function cle(valeur) {
  return normaliser(valeur).replace(/\\s+\\d+$/, '');
}

const INDEX = new Map();
for (const f of FRANCHISES) {
  for (const p of f.pers) {
    const k = cle(p);
    if (k && !INDEX.has(k)) INDEX.set(k, { franchise: f.nom, plateforme: f.plateforme });
  }
}

/**
 * Déduit franchise et plateforme d'après le nom d'une image.
 * @returns {{franchise: string, plateforme: string} | null} null = à classer.
 */
export function classifier(nom) {
  const k = cle(nom);
  if (!k) return null;
  if (INDEX.has(k)) return INDEX.get(k);
  const premier = k.split(' ')[0];
  if (premier.length > 2 && INDEX.has(premier)) return INDEX.get(premier);
  return null;
}

/** Classement d'une entrée : la main du propriétaire passe avant la déduction. */
export function ranger(item) {
  const devine = classifier(item?.name || item?.file || '');
  return {
    plateforme: item?.platform || devine?.plateforme || '',
    franchise: item?.franchise || devine?.franchise || '',
  };
}

/** Nom lisible d'une plateforme, que la valeur stockée soit un slug ou un nom. */
export function nomPlateforme(valeur) {
  if (!valeur) return '';
  if (PLATEFORMES[valeur]) return PLATEFORMES[valeur];
  const slug = Object.keys(PLATEFORMES).find((s) => PLATEFORMES[s].toLowerCase() === String(valeur).toLowerCase());
  return slug ? PLATEFORMES[slug] : String(valeur);
}

/** Statistiques de classement, pour l'admin (« 596 classées, 63 à classer »). */
export function couvrance(items) {
  const parPlateforme = new Map();
  let classes = 0;
  for (const it of items || []) {
    const { plateforme } = ranger(it);
    if (plateforme) {
      classes += 1;
      parPlateforme.set(plateforme, (parPlateforme.get(plateforme) || 0) + 1);
    }
  }
  return {
    total: (items || []).length,
    classes,
    aClasser: (items || []).length - classes,
    parPlateforme: [...parPlateforme.entries()].sort((a, b) => b[1] - a[1]),
  };
}
`;

await writeFile(new URL('../src/data/franchises.js', import.meta.url), corps, 'utf8');
console.log(`\nécris : ${classes.length} franchises, ${classes.reduce((n, [, v]) => n + v.pers.length, 0)} noms`);
