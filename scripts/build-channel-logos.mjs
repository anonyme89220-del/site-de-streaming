#!/usr/bin/env node
/**
 * Génère src/data/channel-logos.json : slug Fluxora → URL de logo réel.
 *
 *   node scripts/build-channel-logos.mjs
 *
 * Source : base publique iptv-org (channels.json + logos.json, ~36 000 logos).
 * La table est compilée dans le dépôt pour qu'aucune requête lourde ne soit
 * faite côté visiteur. Relance le script pour rafraîchir les correspondances.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, 'src/data/channel-logos.json');

const getJson = async (url, timeout = 60_000) => {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeout) });
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  return res.json();
};

/** EnlèveQuality/ponctuation/accents pour comparer des noms de chaînes. */
const QUALITY = /\b(1080p|720p|576p|480p|4k|uhd|fhd|hd|sd|live during events only|event only|events only|backup|alt)\b/g;
const norm = (raw) => {
  let s = String(raw || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  s = s.replace(/\[[^\]]*\]/g, ' ').replace(/\([^)]*\)/g, ' ');
  s = s.replace(/&/g, ' and ').replace(/\+/g, ' plus ').replace(/:/g, ' ').replace(/'/g, '');
  s = s.replace(QUALITY, ' ');
  return s.replace(/[^a-z0-9]/g, '');
};

/** Suffixes techniques que Fluxora ajoute aux slugs. */
const slugKey = (slug) => norm(String(slug || '').replace(/-(b|s|c|a|d|e|f|h|l|m)$/, ''));

console.log('→ Catalogue Fluxora…');
const channels = [];
let page = 1;
let totalPages = 1;
do {
  const d = await getJson(`https://fluxora.sbs/api/tv/channels?page=${page}&per_page=100`);
  channels.push(...(d.data || []));
  totalPages = Number(d.pagination?.total_pages) || 1;
  page += 1;
} while (page <= totalPages && page <= 15);
console.log(`  ${channels.length} chaînes`);

console.log('→ Base iptv-org…');
const [iptvChannels, iptvLogos] = await Promise.all([
  getJson('https://iptv-org.github.io/api/channels.json'),
  getJson('https://iptv-org.github.io/api/logos.json'),
]);

const logoById = new Map();
for (const l of iptvLogos) {
  if (l.in_use && l.url && !logoById.has(l.channel)) logoById.set(l.channel, l.url);
}

const index = new Map(); // clé normalisée → Set<url>
const add = (key, url) => {
  if (!key) return;
  if (!index.has(key)) index.set(key, new Set());
  index.get(key).add(url);
};
for (const c of iptvChannels) {
  const url = logoById.get(c.id);
  if (!url) continue;
  add(norm(c.name), url);
  (c.alt_names || []).forEach((n) => add(norm(n), url));
  add(norm(String(c.id).split('.')[0]), url);
}
console.log(`  ${index.size} clés, ${logoById.size} logos`);

const map = {};
let byName = 0;
let bySlug = 0;
let byPartial = 0;
for (const c of channels) {
  const nKey = norm(c.name);
  const sKey = slugKey(c.slug);
  let url = index.get(nKey)?.values().next().value;
  if (url) byName += 1;
  else {
    url = index.get(sKey)?.values().next().value || index.get(nKey)?.values().next().value;
    if (url) bySlug += 1;
  }
  if (!url) {
    // containment univoque (>= 5 caractères) : « canalplusfhd » → « canalplus »,
    // « cnewsparis » → « cnews ». On n'accepte que s'il n'y a qu'UN seul candidat,
    // pour ne pas associer un logo au mauvais dérivé (beIN 1 vs beIN 2…).
    const keys = nKey.length >= 5 ? [nKey] : [];
    for (const k of keys) {
      const candidates = [...index.keys()].filter(
        (x) => x.length >= 5 && (k.startsWith(x) || x.startsWith(k) || k.includes(x) || x.includes(k))
      );
      const unique = new Set(candidates.flatMap((x) => [...index.get(x)]));
      if (unique.size === 1) {
        url = unique.values().next().value;
        byPartial += 1;
      }
    }
  }
  if (url) map[c.slug] = url;
}

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(map, null, 0));
console.log(
  `\n✓ ${Object.keys(map).length}/${channels.length} logos résolus ` +
    `(nom ${byName}, slug ${bySlug}, univoque ${byPartial}) → ${OUT.replace(ROOT + '/', '')}`
);
