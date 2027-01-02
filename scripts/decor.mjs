/* Le décor (guirlande, neige) doit suivre la machine : complet sur un poste
   normal, réduit sur un appareil modeste, absent si la liaison est économique.
   Usage : node scripts/decor.mjs [base]                                       */
import { chromium } from 'playwright';

const BASE = process.argv[2] || 'http://127.0.0.1:4174/';
const b = await chromium.launch({ args: ['--no-sandbox'] });

let ok = 0; let ko = 0;
const check = (label, cond, detail = '') => {
  if (cond) { ok += 1; console.log(`  ✓ ${label}`); }
  else { ko += 1; console.log(`  ✗ ${label} ${detail}`); }
};

const tester = async (label, fabrique, attend) => {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(() => {
    window.localStorage.setItem('orion.profiles.v1', JSON.stringify({
      profiles: [{ id: '00000000-0000-4000-8000-0000000000aa', name: 'Alex', avatar: '', kid: false }],
      current: '00000000-0000-4000-8000-0000000000aa',
    }));
    window.sessionStorage.setItem('orion.splash.seen', '1');
    window.sessionStorage.setItem('orion.gate.seen', '1');
  });
  await ctx.addInitScript(fabrique);
  const p = await ctx.newPage();
  const erreurs = [];
  p.on('pageerror', (e) => erreurs.push(String(e)));
  await p.goto(new URL('.', BASE).href, { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('.media-rail', { timeout: 40000 });
  if (attend.rangees > 0) await p.waitForSelector('.yl-lights-row', { timeout: 8000 }).catch(() => {});
  await p.waitForTimeout(1200);
  const rangees = await p.locator('.yl-lights-row').count();
  const flocons = await p.locator('.yl-flake').count();
  check(`${label} : ${attend.rangees} rangée(s) d’ampules`, rangees === attend.rangees, `${rangees}`);
  check(`${label} : ${attend.flocons} flocon(s)`, flocons === attend.flocons, `${flocons}`);
  check(`${label} : aucune erreur JavaScript`, erreurs.length === 0, erreurs.slice(0, 1).join(''));
  await ctx.close();
};

console.log('【 Le décor suit la machine 】');
await tester('poste normal',
  () => {
    Object.defineProperty(navigator, 'deviceMemory', { get: () => 8, configurable: true });
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8, configurable: true });
  }, { rangees: 3, flocons: 30 });

await tester('appareil modeste',
  () => {
    Object.defineProperty(navigator, 'deviceMemory', { get: () => 2, configurable: true });
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 2, configurable: true });
  }, { rangees: 1, flocons: 10 });

await tester('liaison économique',
  () => {
    Object.defineProperty(navigator, 'deviceMemory', { get: () => 8, configurable: true });
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8, configurable: true });
    Object.defineProperty(navigator, 'connection', {
      configurable: true,
      value: { saveData: true, effectiveType: '4g' },
    });
  }, { rangees: 0, flocons: 0 });

await tester('réseau très lent',
  () => {
    Object.defineProperty(navigator, 'deviceMemory', { get: () => 8, configurable: true });
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8, configurable: true });
    Object.defineProperty(navigator, 'connection', {
      configurable: true,
      value: { saveData: false, effectiveType: '2g' },
    });
  }, { rangees: 0, flocons: 0 });

console.log('\n【 La liaison commande la taille du fond de la une 】');
{
  // w1280 ≈ 250 Ko, w780 ≈ 90 Ko : sur une liaison étroite, ces 160 Ko décident
  // du temps d'affichage, puisque c'est ce fond qui est le plus grand élément.
  const attendu = (lien) => (lien.lente ? /^w780\// : /^w1280\//);
  for (const lien of [
    { label: '4g mesurée à 8 Mbit/s', downlink: 8, effectiveType: '4g', lente: false },
    { label: '4g mesurée à 1,6 Mbit/s', downlink: 1.6, effectiveType: '4g', lente: true },
    { label: '3g', downlink: 1.4, effectiveType: '3g', lente: true },
    { label: 'économie de données', downlink: 10, effectiveType: '4g', saveData: true, lente: true },
  ]) {
    const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 } });
    await ctx.addInitScript(({ l }) => {
      window.localStorage.setItem('orion.profiles.v1', JSON.stringify({
        profiles: [{ id: '00000000-0000-4000-8000-0000000000aa', name: 'Alex', avatar: '', kid: false }],
        current: '00000000-0000-4000-8000-0000000000aa',
      }));
      window.sessionStorage.setItem('orion.splash.seen', '1');
      window.sessionStorage.setItem('orion.gate.seen', '1');
      Object.defineProperty(window.navigator, 'connection', { value: l, configurable: true });
    }, { l: { downlink: lien.downlink, effectiveType: lien.effectiveType, saveData: !!lien.saveData, rtt: 150 } });
    const p = await ctx.newPage();
    await p.goto(new URL('.', BASE).href, { waitUntil: 'domcontentloaded' });
    await p.waitForSelector('.hero-bg', { timeout: 40000 });
    await p.waitForTimeout(1200);
    const src = await p.evaluate(() => document.querySelector('.hero-bg').getAttribute('src').replace(/.*\/p\//, ''));
    const srcset = await p.evaluate(() => document.querySelector('.hero-bg').getAttribute('srcset') || '');
    const offres = (v) => ((v.match(/\/p\/(w\d+)\//g) || []).map((x) => x.slice(3, -1)).join('+'));   // '/p/w185/' → 'w185'
    check(`fond de la une : ${lien.label}`, attendu(lien).test(src) && srcset.split(',').length === (lien.lente ? 1 : 2),
      `src=${src.split('/')[0]} · ${offres(srcset)}`);
    // Les affiches des rangées : 47 vignettes, donc le gros du poids de la page.
    await p.waitForSelector('.media-card img', { timeout: 40000 });
    const carte = await p.evaluate(() => document.querySelector('.media-card img').getAttribute('srcset'));
    check(`  et les vignettes : ${lien.label}`,
      offres(carte) === (lien.lente ? 'w92+w154' : 'w185+w342'), offres(carte));
    await ctx.close();
  }
}

await b.close();
console.log(`\n${ok} réussis, ${ko} échoués`);
process.exit(ko ? 1 : 0);
