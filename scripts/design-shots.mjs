/* Captures de la charte « soirée » : avant/après, desktop et mobile.
   Usage : node scripts/design-shots.mjs [base] [mot-de-passe]            */
import { chromium } from 'playwright';

const BASE = process.argv[2] || 'https://anonyme89220-del.github.io/site-de-streaming/';
const PASS = process.argv[3] || 'galerie-orion-2027';

const AMORCE = () => {
  Object.defineProperty(navigator, 'deviceMemory', { get: () => 8, configurable: true });
  Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8, configurable: true });
  window.localStorage.setItem('orion.profiles.v1', JSON.stringify({
    profiles: [{ id: '00000000-0000-4000-8000-0000000000aa', name: 'Alex', avatar: '43d08900-594c-11ed-b8c4-0ed5d266c077', kid: false }],
    current: '00000000-0000-4000-8000-0000000000aa',
  }));
  window.sessionStorage.setItem('orion.splash.seen', '1');
  window.sessionStorage.setItem('orion.gate.seen', '1');
};

const b = await chromium.launch({ args: ['--no-sandbox'] });
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.addInitScript(AMORCE);
const p = await ctx.newPage();
p.on('pageerror', (e) => console.log('PAGEERROR: ' + String(e).slice(0, 160)));

const centre = async (sel) => {
  await p.waitForSelector(sel, { timeout: 40000 });
  await p.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center', behavior: 'instant' }), sel);
  await p.waitForTimeout(1600);
};

await p.goto(new URL('.', BASE).href, { waitUntil: 'domcontentloaded' });
await p.waitForSelector('.media-rail', { timeout: 40000 });
await p.waitForTimeout(2500);
await p.screenshot({ path: 'captures/apres-hero.png' });
await centre('.yl-moods'); await p.screenshot({ path: 'captures/apres-humeurs.png' });
await centre('.media-rail.is-ranked'); await p.screenshot({ path: 'captures/apres-top10.png' });
await centre('.yl-gal'); await p.screenshot({ path: 'captures/apres-galerie-strip.png' });
await centre('.yl-surprise'); await p.screenshot({ path: 'captures/apres-bandeau.png' });

await p.goto(new URL('films', BASE).href, { waitUntil: 'domcontentloaded' });
await p.waitForSelector('.poster-grid .media-card', { timeout: 40000 });
await p.waitForTimeout(1200);
await p.screenshot({ path: 'captures/apres-films.png' });
await p.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
await p.waitForTimeout(900);
await p.screenshot({ path: 'captures/apres-footer.png' });

// Le sélecteur d'avatars, onglet « Mes images publiées ».
await p.goto(new URL('profils', BASE).href, { waitUntil: 'domcontentloaded' });
await p.waitForSelector('.pf-card-add', { timeout: 40000 });
// Le sélecteur d'avatars s'ouvre depuis l'édition d'un profil.
await p.locator('.pf-card-add').click();
await p.waitForSelector('#pf-name', { timeout: 20000 });
await p.fill('#pf-name', 'Soirée');
await p.locator('.pf-avatar-btn').click();
await p.waitForSelector('.av-sources', { timeout: 20000 });
await p.locator('.av-src', { hasText: 'Mes images publiées' }).click();
await p.waitForSelector('.av-tile', { timeout: 30000 });
await p.waitForTimeout(1200);
await p.screenshot({ path: 'captures/apres-avatars-plateformes.png' });
await p.locator('.av-cat', { hasText: 'Crunchyroll' }).click();
await p.waitForTimeout(1200);
await p.screenshot({ path: 'captures/apres-avatars-franchises.png' });
await p.keyboard.press('Escape');

// L'onglet de classement de la zone d'ajout.
await p.goto(new URL('maj-galerie', BASE).href, { waitUntil: 'domcontentloaded' });
await p.waitForSelector('.gal-gate', { timeout: 30000 });
await p.fill('.gal-gate input[type=password]', PASS);
await p.click('.gal-gate button[type=submit]');
await p.waitForSelector('.gal-card', { timeout: 20000 });
await p.getByRole('tab', { name: /Classement des images/ }).click();
await p.waitForTimeout(600);
await p.screenshot({ path: 'captures/apres-classement-onglet.png' });
await ctx.close();

const mctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await mctx.addInitScript(AMORCE);
const mp = await mctx.newPage();
await mp.goto(new URL('.', BASE).href, { waitUntil: 'domcontentloaded' });
await mp.waitForSelector('.yl-moods', { timeout: 40000 });
await mp.waitForTimeout(1500);
await mp.screenshot({ path: 'captures/apres-mobile.png' });
await b.close();
console.log('captures écrites dans captures/');
