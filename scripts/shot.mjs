/* eslint-disable no-console */
/**
 * Capture réelle du site (Playwright + Chromium headless).
 *   node scripts/shot.mjs <route> <fichier.png> [largeur] [hauteur] [attendre] [délai ms] [pleine page]
 * Nécessite : un serveur statique servant dist/ sur http://127.0.0.1:4173
 */
import { chromium } from 'playwright';

const [, , route = '/', out = '/tmp/shot.png', w = '1440', h = '900', waitSel = '', delay = '2500', full = ''] = process.argv;
const base = process.env.SHOT_BASE || 'http://127.0.0.1:4173/';
const url = new URL(route.replace(/^\//, ''), base).href;

const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: { width: Number(w), height: Number(h) },
  deviceScaleFactor: Number(process.env.SHOT_DPR || 2),
});
// Profil « déjà connu » + intro déjà jouée : la capture porte sur le site, pas sur
// la porte. SHOT_FRESH=1 laisse le parcours complet (intro → « Qui regarde ? »).
if (!process.env.SHOT_FRESH) {
  await ctx.addInitScript(() => {
    window.localStorage.setItem('orion.profiles.v1', JSON.stringify({
      profiles: [
        { id: '00000000-0000-4000-8000-0000000000aa', name: 'Alex', avatar: '43d08900-594c-11ed-b8c4-0ed5d266c077', kid: false },
        { id: '00000000-0000-4000-8000-0000000000bb', name: 'Nina', avatar: '0a9bbc50-594b-11ed-b8c4-0eb63fe83df9', kid: false },
        { id: '00000000-0000-4000-8000-0000000000cc', name: 'Enfants', avatar: '3c4b6960-594b-11ed-b8c4-0e7f4e2f1a35', kid: true },
      ],
      current: '00000000-0000-4000-8000-0000000000aa',
    }));
    window.sessionStorage.setItem('orion.splash.seen', '1');
    window.sessionStorage.setItem('orion.gate.seen', '1');
  });
}

const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.message)));
page.on('response', (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url().slice(0, 110)}`); });
page.on('requestfailed', (r) => errors.push(`FAIL ${r.failure()?.errorText} ${r.url().slice(0, 90)}`));
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });

const scrollTo = process.argv[9] || '';   // 9e argument, le 8e étant « full »
await page.goto(url, { waitUntil: 'domcontentloaded' });
if (waitSel) await page.waitForSelector(waitSel, { timeout: 25000 }).catch(() => console.log(`(sélecteur absent : ${waitSel})`));
await page.waitForTimeout(Number(delay));
// SHOT_TYPE=".selecteur::texte" : saisit dans un champ (test de bout en bout)
if (process.env.SHOT_TYPE) {
  const [sel, txt] = process.env.SHOT_TYPE.split('::');
  await page.waitForSelector(sel, { timeout: 15000 }).catch(() => {});
  await page.fill(sel, txt).catch((e) => console.log('saisie:', String(e).slice(0, 60)));
  await page.keyboard.press('Enter').catch(() => {});
  await page.waitForTimeout(3000);
}
if (process.env.SHOT_EVAL) await page.evaluate(process.env.SHOT_EVAL).catch((e) => console.log('eval:', String(e).slice(0, 80)));
if (scrollTo) {
  await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 90, behavior: 'instant' });
  }, scrollTo);
  await page.waitForTimeout(700);
}
await page.screenshot({ path: out, fullPage: full === 'full' });
console.log('capturé :', url, '→', out, errors.length ? `· ${errors.length} erreur(s) JS` : '· aucune erreur JS');
if (errors.length) console.log(errors.slice(0, 4).join('\n'));
await browser.close();
