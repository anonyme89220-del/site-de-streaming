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

await b.close();
console.log(`\n${ok} réussis, ${ko} échoués`);
process.exit(ko ? 1 : 0);
