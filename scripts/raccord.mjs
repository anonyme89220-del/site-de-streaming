/* Raccords sombres : une rangée de pixels noticeably plus noire que ses voisines
   est presque toujours un défaut de peinture — bordure transparente sous un fond
   dégradé, `background-clip` qui déborde, bord de `backdrop-filter`. Le 2 janvier
   2027, le bandeau haut dessinait ainsi un trait noir d'un pixel sur l'image de
   la une, invisible sur fond noir et très visible sur une affiche claire.
   Usage : node scripts/raccord.mjs [base]                                      */
import { chromium } from 'playwright';

const BASE = process.argv[2] || 'http://127.0.0.1:4174/';
const HAUTEUR = 520;          // bandeau + début du contenu
const SEUIL = 22;             // écart de luminance qu'aucune image ne justifie sur 1 px
const b = await chromium.launch({ args: ['--no-sandbox'] });

let ok = 0; let ko = 0;
const check = (label, cond, detail = '') => {
  if (cond) { ok += 1; console.log(`  ✓ ${label}`); }
  else { ko += 1; console.log(`  ✗ ${label} ${detail}`); }
};

/**
 * Moyenne de luminance par rangée, sur toute la largeur hors marges.
 * On décode la capture dans la page : pas de dépendance à une librairie d'image.
 */
const rangees = async (p, buf, w, h) => p.evaluate(async ({ dataUrl, H }) => {
  const im = new Image();
  await new Promise((res, rej) => { im.onload = res; im.onerror = rej; im.src = dataUrl });
  const c = document.createElement('canvas');
  c.width = im.width; c.height = im.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  const x0 = Math.round(c.width * 0.08);
  const x1 = c.width - x0;
  const out = [];
  for (let y = 0; y < c.height; y++) {
    let s = 0;
    for (let x = x0; x < x1; x++) {
      const i = (y * c.width + x) * 4;
      s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
    }
    out.push(s / (x1 - x0));
  }
  return out;
}, { dataUrl: `data:image/png;base64,${buf.toString('base64')}`, H: HAUTEUR });

const chercheFente = (v) => {
  const fentes = [];
  for (let y = 3; y < v.length - 3; y++) {
    const auDessus = (v[y - 2] + v[y - 1]) / 2;
    const auDessous = (v[y + 1] + v[y + 2]) / 2;
    // Une vraie fente : voisines d'accord entre elles, et cette rangée bien plus noire.
    if (Math.abs(auDessus - auDessous) < 10 && Math.min(auDessus, auDessous) - v[y] > SEUIL) {
      fentes.push({ y: y + 0, creux: Math.round(v[y]), voisines: Math.round(Math.min(auDessus, auDessous)) });
    }
  }
  return fentes;
};

console.log('【 Bandeau haut : pas de trait sous la barre d’onglets 】');
for (const [largeur, hauteur, nom] of [[1800, 1000, 'ordinateur'], [1280, 720, 'box TV 720p'], [390, 844, 'téléphone']]) {
  const ctx = await b.newContext({ viewport: { width: largeur, height: hauteur }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => {
    window.localStorage.setItem('orion.profiles.v1', JSON.stringify({
      profiles: [{ id: '00000000-0000-4000-8000-0000000000aa', name: 'Alex', avatar: '', kid: false }],
      current: '00000000-0000-4000-8000-0000000000aa',
    }));
    window.sessionStorage.setItem('orion.splash.seen', '1');
    window.sessionStorage.setItem('orion.gate.seen', '1');
    Object.defineProperty(window.navigator, 'deviceMemory', { get: () => 8, configurable: true });
    Object.defineProperty(window.navigator, 'hardwareConcurrency', { get: () => 8, configurable: true });
  });
  const p = await ctx.newPage();
  await p.bringToFront();
  await p.goto(new URL('.', BASE).href, { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('.hero-bg', { timeout: 60000 });
  await p.waitForTimeout(2500);
  const buf = await p.screenshot({ clip: { x: 0, y: 0, width: largeur, height: Math.min(HAUTEUR, hauteur) } });
  const v = await rangees(p, buf, largeur, hauteur);
  const fentes = chercheFente(v);
  check(`${nom} : aucune rangée noire isolée en haut de page`, fentes.length === 0,
    fentes.map((f) => `y=${f.y} (${f.creux} contre ${f.voisines})`).join(', '));

  // Le raccord doit rester propre une fois le bandeau passé en mode « défilé ».
  await p.evaluate(() => window.scrollTo(0, 400));
  await p.waitForTimeout(900);
  const buf2 = await p.screenshot({ clip: { x: 0, y: 0, width: largeur, height: Math.min(200, hauteur) } });
  const v2 = await rangees(p, buf2, largeur, 200);
  const f2 = chercheFente(v2.slice(0, 160));
  check(`${nom} : rien à redire non plus après défilement`, f2.length === 0,
    f2.map((f) => `y=${f.y} (${f.creux} contre ${f.voisines})`).join(', '));
  await ctx.close();
}

await b.close();
console.log(`\n${ok} réussis, ${ko} échoués`);
process.exit(ko ? 1 : 0);
