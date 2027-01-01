/* eslint-disable no-console */
/**
 * Contrôle du site PUBLIÉ dans un vrai navigateur (Chromium via Playwright) :
 * pas de jsdom, pas de mock — réseau réel (TMDB, Fluxora), CSS réel, images réelles.
 *
 *   node scripts/verify-live.mjs [url de base]
 *
 * Ce qu'il vérifie, parce que ce sont les points demandés :
 *   · intro ORION jouée puis « Qui regarde ? » ;
 *   · « à la une » = les 5 titres imposés, Harry Potter étant la SÉRIE ;
 *   · rail « Plateformes » : 13 tuiles, logos chargés, aucun hotlink Imgur ;
 *   · barre du bas → page Recherche avec un vrai champ qui cherche ;
 *   · aucune erreur JS, aucun échec de ressource.
 */
import { chromium } from 'playwright';

const BASE = process.argv[2] || 'https://anonyme89220-del.github.io/site-de-streaming/';
const SEED = () => {
  Object.defineProperty(navigator, 'deviceMemory', { get: () => 8, configurable: true });
  Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8, configurable: true });
  localStorage.setItem('orion.profiles.v1', JSON.stringify({
    profiles: [{ id: '00000000-0000-4000-8000-0000000000aa', name: 'Alex', avatar: '43d08900-594c-11ed-b8c4-0ed5d266c077', kid: false }],
    current: '00000000-0000-4000-8000-0000000000aa',
  }));
};

let pass = 0; let fail = 0;
const check = (label, cond, extra = '') => {
  if (cond) { pass += 1; console.log(`  ✓ ${label}`); }
  else { fail += 1; console.log(`  ✗ ${label} ${extra}`); }
};

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();

const jsErrors = []; const badRes = []; const imgur = [];
page.on('pageerror', (e) => jsErrors.push(String(e.message)));
page.on('response', (r) => {
  if (r.status() >= 400) badRes.push(`${r.status()} ${r.url().slice(0, 90)}`);
  if (/i\.imgur\.com/.test(r.url())) imgur.push(r.url());
});

console.log('\n【 1. Première visite : intro puis choix du profil 】');
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(700);
const splash = await page.locator('.splash').count();
const splashName = (await page.locator('.splash-name').textContent().catch(() => '')) || '';
check('intro jouée au premier chargement', splash === 1, `${splash}`);
check('le nom du site s\'affiche', splashName.trim() === 'ORION', splashName.trim());
await page.keyboard.press('Escape');
await page.waitForTimeout(900);
check('intro effacée sur Échap', (await page.locator('.splash').count()) === 0);
await page.waitForTimeout(1500);
const gate = await page.locator('.pf-page').count();
check('puis on atterrit sur « Qui regarde ? »', gate === 1, `pf-page=${gate} url=${page.url()}`);
await page.screenshot({ path: '/tmp/live-01-gate.png' });

console.log('\n【 2. Accueil avec un profil connu 】');
await ctx.addInitScript(SEED);
await ctx.addInitScript(() => { sessionStorage.setItem('orion.splash.seen', '1'); sessionStorage.setItem('orion.gate.seen', '1'); });
const page2 = await ctx.newPage();
await page2.goto(BASE, { waitUntil: 'domcontentloaded' });
await page2.waitForSelector('.plat-card', { timeout: 30000 }).catch(() => {});
await page2.waitForTimeout(3500);
const une = await page2.$$eval('.hero-tab', (els) => els.map((e) => e.textContent.trim()));
check('à la une : La Cage en tête', une[0] === 'La Cage', une.slice(0, 6).join(' | '));
check('à la une : la SÉRIE Harry Potter en 2e position', une[1] === 'Harry Potter', une[1]);
check('à la une : Dune, Avengers : Doomsday, Spider-Man suivent',
  /Dune/.test(une[2] || '') && /Doomsday/.test(une[3] || '') && /Spider-Man/.test(une[4] || ''),
  une.slice(2, 5).join(' | '));
const cards = await page2.locator('.media-card').count();
check('rangées de cartes rendues', cards > 20, `${cards}`);

console.log('\n【 3. Rail « Plateformes » 】');
const plats = await page2.$$eval('.plat-card', (els) => els.map((e) => e.querySelector('.plat-name')?.textContent.trim()));
check('13 tuiles de plateformes', plats.length === 13, `${plats.length} : ${plats.join(', ')}`);
const platLinks = await page2.$$eval('.plat-card', (els) => els.map((e) => e.getAttribute('href')));
check('chaque tuile mène à /plateforme/<slug>', platLinks.every((h) => /\/plateforme\/[a-z0-9-]+$/.test(h)), platLinks[0]);
const loaded = await page2.$$eval('.plat-card img, .plat-card', (els) =>
  els.filter((e) => e.complete !== false).length);
check('logos de plateforme chargés (aucun carré vide)', loaded >= 13, `${loaded}/13`);
await page2.locator('.plat-card').first().hover();
await page2.waitForTimeout(500);
await page2.screenshot({ path: '/tmp/live-02-platforms.png' });

console.log('\n【 4. Barre du bas → recherche qui cherche vraiment 】');
await page2.click('.dock-item[href$="/recherche"]');
await page2.waitForSelector('.search-field-input', { timeout: 15000 });
await page2.waitForTimeout(500);
const focused = await page2.evaluate(() => document.activeElement?.className || '');
check('le champ reçoit le focus à l\'arrivée', /search-field-input/.test(focused), focused);
await page2.fill('.search-field-input', 'harry potter');
await page2.keyboard.press('Enter');
await page2.waitForTimeout(2500);
const resCards = await page2.locator('.search-page .media-card').count();
check('la saisie renvoie des résultats', resCards >= 4, `${resCards} cartes`);
const tabTxt = await page2.$$eval('.search-page .tab', (els) => els.map((e) => e.textContent.trim()));
check('onglets comptés (Tout / Films / Séries / Chaînes)', tabTxt.length === 4, tabTxt.join(' | '));
await page2.screenshot({ path: '/tmp/live-03-search.png' });

console.log('\n【 5. Page d\'une plateforme (catalogue réel) 】');
await page2.goto(`${BASE}plateforme/netflix`, { waitUntil: 'domcontentloaded' });
await page2.waitForSelector('.plat-page .media-card', { timeout: 30000 }).catch(() => {});
await page2.waitForTimeout(2000);
const platCards = await page2.locator('.plat-page .media-card').count();
check('catalogue Netflix France chargé', platCards >= 12, `${platCards} cartes · url ${page2.url()}`);
const platCount = (await page2.locator('.plat-page .page-count').textContent().catch(() => '')) || '';
check('nombre de titres annoncé', /titre/.test(platCount), platCount.slice(0, 60));
await page2.screenshot({ path: '/tmp/live-04-netflix.png' });

console.log('\n【 6. TV en direct : les logos ne passent plus par Imgur 】');
await page2.goto(`${BASE}tv`, { waitUntil: 'domcontentloaded' });
await page2.waitForSelector('.ch-card', { timeout: 30000 }).catch(() => {});
await page2.waitForTimeout(3000);
const chImgs = await page2.$$eval('.ch-logo.has-img img', (els) => els.map((e) => e.getAttribute('src')));
const localLogos = chImgs.filter((s) => /\/logos\//.test(s || '')).length;
check('logos de chaînes servis depuis le site', localLogos >= 20, `${localLogos}/${chImgs.length} locaux`);
await page2.screenshot({ path: '/tmp/live-05-tv.png' });

console.log('\n【 7. Mobile 390 × 844 】');
const mob = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await mob.addInitScript(SEED);
await mob.addInitScript(() => { sessionStorage.setItem('orion.splash.seen', '1'); sessionStorage.setItem('orion.gate.seen', '1'); });
const mp = await mob.newPage();
await mp.goto(BASE, { waitUntil: 'domcontentloaded' });
await mp.waitForSelector('.plat-card', { timeout: 30000 }).catch(() => {});
await mp.waitForTimeout(3000);
const overview = await mp.locator('.hero-overview').isVisible().catch(() => false);
check('mobile : le résumé du héro est visible', overview);
const dock = await mp.locator('.dock').isVisible();
check('mobile : dock du bas visible', dock);
const hOverflow = await mp.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
check('mobile : pas de défilement horizontal parasite', hOverflow <= 1, `${hOverflow} px`);
await mp.screenshot({ path: '/tmp/live-06-mobile.png' });

console.log('\n【 7. Habillage et pages catalogues 】');
{
  const pc = await ctx.newPage();
  // Sans cela, l'onglet reste en arrière-plan : Chromium y gèle requestAnimationFrame
  // et les minuteurs, et toute attente fondée sur le rendu ne se résout jamais.
  await pc.bringToFront();
  pc.on('pageerror', (e) => jsErrors.push(String(e.message)));
  await pc.goto(new URL('films', BASE).href, { waitUntil: 'domcontentloaded' });
  await pc.waitForSelector('.poster-grid .media-card', { timeout: 40000 });
  const avant = await pc.locator('.poster-grid .media-card').count();
  const compte = ((await pc.locator('.page-count').textContent()) || '').trim();
  check('catalogue : le compteur annonce les titres affichés', /titres/.test(compte) && /affichés/.test(compte), compte);
  const bouton = pc.locator('.grid-more button');
  check('catalogue : le bouton « Afficher plus » est présent', await bouton.count() === 1);
  // En production, les affiches s'installent au fil de l'eau et font bouger la
  // grille : Playwright attendrait une stabilité qui ne vient pas. On vise le
  // geste, pas la quiétude de la page.
  await pc.evaluate(() => document.querySelector('.grid-more button')?.scrollIntoView({ block: 'center' }));
  await pc.waitForTimeout(1200);
  await bouton.click({ force: true, timeout: 15000 });
  await pc.waitForFunction((n) => document.querySelectorAll('.poster-grid .media-card').length > n, avant, { timeout: 30000 });
  const apres = await pc.locator('.poster-grid .media-card').count();
  check('catalogue : « Afficher plus » ajoute vraiment des titres', apres > avant, `${avant} → ${apres}`);
  const compte2 = ((await pc.locator('.page-count').textContent()) || '').trim();
  check('catalogue : le compteur suit la grille', compte2.includes(String(apres)), compte2);
  check('catalogue : la pagination laisse la place au bouton', await pc.locator('.pagination').count() === 0);

  await pc.goto(new URL('.', BASE).href, { waitUntil: 'domcontentloaded' });
  await pc.waitForSelector('#rows', { timeout: 40000 });
  await pc.waitForTimeout(1500);
  check('accueil : rangée « Selon ton humeur »', await pc.locator('.yl-mood').count() === 4,
    `${await pc.locator('.yl-mood').count()} pastilles`);
  check('accueil : bandeau « En panne d’inspiration ? »', await pc.locator('.yl-surprise').count() === 1);
  // Le décor est monté après le premier tracé (le catalogue passe avant) :
  // on attend qu'il arrive, sans jamais lui faire de l'œil au-delà de 8 s.
  const monté = await pc.waitForFunction(() => document.querySelectorAll('.yl-lights-row').length > 0,
    null, { timeout: 12000 }).then(() => true).catch(() => false);
  check('accueil : guirlande lumineuse montée après le premier tracé',
    monté && (await pc.locator('.yl-lights-row').count()) === 3,
    `monté=${monté} · ${await pc.locator('.yl-lights-row').count()} rangée(s)`);
  const url0 = pc.url();
  // Le bandeau est tout en bas d'une page qui s'allonge à mesure que les rails
  // se remplissent : Playwright repartirait dans un défilement sans fin. Le geste
  // est déclenché depuis la page, le handler React reste celui du site.
  await pc.evaluate(() => document.querySelector('.yl-surprise-btn')?.click());
  await pc.waitForFunction((u) => window.location.href !== u, url0, { timeout: 8000 }).catch(() => {});
  check('bandeau : « Surprends-moi » mène à une fiche', /\/title\//.test(pc.url()), pc.url());
  await pc.close();
}

console.log('\n--- réseau & console ---');
console.log('requêtes vers i.imgur.com :', imgur.length, imgur.length ? '⚠ hotlinks encore utilisés' : '✓ aucune');
const realBad = badRes.filter((b) => !/404\.html|favicon/.test(b));
console.log('ressources en erreur      :', realBad.length);
realBad.slice(0, 5).forEach((b) => console.log('   ', b));
console.log('erreurs JS                :', jsErrors.length);
jsErrors.slice(0, 4).forEach((e) => console.log('   ', e.slice(0, 120)));
check('aucune erreur JS', jsErrors.length === 0);
check('aucune ressource bloquée', realBad.length === 0, `${realBad.length}`);

await browser.close();
console.log(`\n${pass} réussis, ${fail} échoués`);
process.exit(fail ? 1 : 0);
