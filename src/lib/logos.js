import REAL_LOGOS from '../data/channel-logos.json';

/**
 * Identité visuelle par chaîne : logo réel quand on en a un, sinon un badge
 * typographique dérivé du nom (jamais le SVG générique du fournisseur).
 */

const strip = (name) =>
  String(name || '')
    .replace(/\[.*?\]/g, ' ')
    .replace(/\(.*?\)/g, ' ')
    .replace(/\b(fhd|uhd|hd|sd|4k|1080p|720p)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Initiales lisibles : « BE: ELEVEN SPORTS 1 HD » → « BE », « CANAL+ CINEMA » → « C+ ». */
export function channelInitials(name) {
  const clean = strip(name);
  if (!clean) return 'TV';
  const first = clean.split(' ')[0].replace(/[^0-9A-Za-zÀ-ÿ+]/g, '');
  if (/^\d/.test(clean)) return clean.replace(/\s/g, '').slice(0, 3).toUpperCase();
  if (/^canal/i.test(clean)) return first === 'CANAL' || first === 'CANAL+' ? 'C+' : first.toUpperCase();
  if (/^(france|fr)\b/i.test(clean)) {
    const m = clean.match(/\b(2|3|4|5|O|3\b)/i);
    return m ? `F${m[1].toUpperCase()}` : 'FR';
  }
  return (first || clean).slice(0, 4).toUpperCase();
}

/** Couleurs de marque (approximation assumée) + teinte déterministe sinon. */
const BRANDS = [
  [/^tf1/i, ['#ffe100', '#1b2a6b']],
  [/^tfx$/i, ['#ff5c39', '#2b1a12']],
  [/^france\s*2$/i, ['#e8402a', '#2b0d09']],
  [/^france\s*3/i, ['#2f7ad1', '#0b1b30']],
  [/^france\s*4/i, ['#3fbfa8', '#08211f']],
  [/^france\s*5/i, ['#63b0e8', '#0a1c2b']],
  [/^france\s*o/i, ['#2fd0c8', '#07262a']],
  [/^france\s*24/i, ['#d93b3b', '#1c0b0b']],
  [/^m6(\s|$)/i, ['#5ac8fa', '#08202e']],
  [/^w9$/i, ['#c04be0', '#1b0a24']],
  [/^6ter$/i, ['#b45cff', '#180a29']],
  [/^(canal\+|canal)/i, ['#ff2d55', '#12060a']],
  [/^c8$/i, ['#ff8a3d', '#241005']],
  [/^(cnews|c-?news)/i, ['#e63946', '#1a0809']],
  [/^lci/i, ['#2d6cdf', '#08152e']],
  [/^(bfmtv|bfm)/i, ['#1ea8e0', '#05202c']],
  [/^nrj/i, ['#ffd400', '#241c00']],
  [/^resto/i, ['#e0653b', '#23100a']],
  [/^arte/i, ['#e4032e', '#1c0409']],
  [/^(bein|be:?)\s?(sports|eleven|max)?/i, ['#ff7a18', '#2a1204']],
  [/^(rmc)/i, ['#ff3b30', '#1e0807']],
  [/^eurosport/i, ['#00a9e0', '#04202c']],
  [/^(be\s?eleven|be:eleven)/i, ['#00c2a8', '#04231f']],
  [/^(canal\+|oCS)/i, ['#ff2d55', '#12060a']],
  [/^ocs/i, ['#ff5e3a', '#230b06']],
  [/^planete/i, ['#4f9df7', '#0a1a2e']],
  [/^(discovery|dmax)/i, ['#4a7bd0', '#0c1526']],
  [/^national\s*geo/i, ['#ffcc00', '#241d00']],
  [/^history/i, ['#c8a25a', '#221a0e']],
  [/^(13e|treizi)/i, ['#a45cff', '#180a29']],
  [/^syfy/i, ['#39c0ff', '#05202e']],
  [/^warnertv/i, ['#f2b705', '#231901']],
  [/^tcm/i, ['#d4483c', '#210a08']],
  [/^serie\s*club/i, ['#e06bb0', '#260d1d']],
  [/^voyage/i, ['#3ec6a0', '#07231d']],
  [/^disney/i, ['#5aa9ff', '#0a1a33']],
  [/^(pixl|pix)/i, ['#ff6a00', '#250f02']],
  [/^cartoon/i, ['#00a3e0', '#04202c']],
  [/^(nick|nickelodeon)/i, ['#ff6f1e', '#271002']],
  [/^teletoon/i, ['#ffb300', '#251900']],
  [/^piwi/i, ['#8ed14f', '#152305']],
  [/^boomerang/i, ['#ff4f9a', '#260817']],
  [/^j-?one/i, ['#ff3d7f', '#250713']],
  [/^game\s*one/i, ['#9b5cff', '#170a29']],
  [/^equidia/i, ['#4fbf7f', '#072113']],
  [/^automoto/i, ['#ff5b3d', '#250a06']],
  [/^(rfm|skyrock|fun\s*radio|mcm)/i, ['#ff9f0a', '#251600']],
  [/^trace/i, ['#00e5c0', '#03231e']],
  [/^tv5/i, ['#3f8cff', '#0a1832']],
  [/^(france\s*info|lcp)/i, ['#2f9bd6', '#05202e']],
  [/^action$/i, ['#e04b4b', '#220808']],
  [/^cin(?:é|e)\+/i, ['#ff2d55', '#12060a']],
  [/^(mtv|bet)/i, ['#ff2d55', '#1e0611']],
];

const hueFrom = (s) => {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) % 360;
  return h;
};

export function channelTheme(name) {
  const clean = strip(name);
  const hit = BRANDS.find(([re]) => re.test(clean));
  if (hit) return { from: hit[1][0], to: hit[1][1] };
  const h = hueFrom(clean || 'tv');
  return { from: `hsl(${h} 72% 62%)`, to: `hsl(${(h + 42) % 360} 60% 16%)` };
}

/**
 * @returns {{src: string|null, kind: 'real'|'generated', initials: string, theme: {from:string,to:string}}}
 */
export function resolveLogo(channel) {
  const real = REAL_LOGOS[channel?.slug] || (channel?.logo && !/fluxora\.sbs\/api\/tv\/logo/.test(channel.logo) ? channel.logo : null);
  return {
    src: real || null,
    kind: real ? 'real' : 'generated',
    initials: channelInitials(channel?.name),
    theme: channelTheme(channel?.name),
  };
}

/** Vrai si un logo réel existe (utile pour trier/ponduaner l'affichage). */
export const hasRealLogo = (channel) => Boolean(REAL_LOGOS[channel?.slug]);
export const logoCoverage = (channels = []) => {
  const total = channels.length;
  const covered = channels.filter((c) => REAL_LOGOS[c.slug]).length;
  return { total, covered, pct: total ? Math.round((covered / total) * 100) : 0 };
};
