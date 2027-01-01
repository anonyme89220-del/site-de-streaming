/* eslint-disable no-console */
/**
 * Test navigateur de la zone d'ajout : déverrouillage, sélection en masse,
 * retraitement réel (redimensionnement + WebP par canvas), et absence d'écriture
 * involontaire. Nécessite un serveur servant dist/ (npm run preview).
 *
 *   node scripts/gallery-ui.mjs [url de base] [mot de passe]
 */
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const BASE = process.argv[2] || 'http://127.0.0.1:4173/';
const PASS = process.argv[3] || 'galerie-orion-2027';

let pass = 0;
let fail = 0;
const check = (label, cond, extra = '') => {
  if (cond) { pass += 1; console.log(`  ✓ ${label}`); }
  else { fail += 1; console.log(`  ✗ ${label} ${extra}`); }
};

/** Deux PNG fabriqués à la volée : l'un géant (pour prouver la réduction), l'autre petit. */
async function makePng(dir) {
  await mkdir(dir, { recursive: true });
  execFileSync('python3', ['-c', `
from PIL import Image
import os
os.makedirs(${JSON.stringify(dir)}, exist_ok=True)
Image.new('RGB', (1600, 1000), (40, 90, 160)).save(${JSON.stringify(dir + '/grande capture d’écran.png')})
Image.new('RGB', (300, 200), (200, 60, 60)).save(${JSON.stringify(dir + '/petite image.png')})
`], { stdio: 'ignore' });
  const size = (f) => statSync(`${dir}/${f}`).size;
  return { big: size('grande capture d’écran.png'), small: size('petite image.png') };
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1568, height: 860 } });
await ctx.addInitScript(() => {
  localStorage.setItem('orion.profiles.v1', JSON.stringify({
    profiles: [{ id: '00000000-0000-4000-8000-0000000000aa', name: 'Alex', avatar: '43d08900-594c-11ed-b8c4-0ed5d266c077', kid: false }],
    current: '00000000-0000-4000-8000-0000000000aa',
  }));
  sessionStorage.setItem('orion.splash.seen', '1');
  sessionStorage.setItem('orion.gate.seen', '1');
});
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));

const dir = '/tmp/gallery-fixtures';
const sizes = await makePng(dir);

await page.goto(new URL('maj-galerie', BASE).href, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.gal-gate', { timeout: 30000 });

console.log('【 Verrouillage 】');
await page.fill('.gal-gate input[type=password]', 'mauvais mot de passe');
await page.click('.gal-gate button[type=submit]');
await page.waitForTimeout(400);
check('un mauvais mot de passe refuse l’accès', await page.locator('.gal-error').count() > 0);
check('la zone d’ajout reste cachée', await page.locator('.gal-card').count() === 0);

await page.fill('.gal-gate input[type=password]', PASS);
await page.click('.gal-gate button[type=submit]');
await page.waitForSelector('.gal-card', { timeout: 10000 });
check('le bon mot de passe ouvre la zone d’ajout', await page.locator('.gal-card').count() >= 4);

console.log('\n【 Sélection et retraitement 】');
// le premier input du bloc est celui « Ajouter des fichiers » (multiple)
const inputs = page.locator('.gal-pick input[type=file]');
await inputs.first().setInputFiles([`${dir}/grande capture d’écran.png`, `${dir}/petite image.png`]);
await page.waitForTimeout(600);
// la note du compteur vit dans la carte large, pas dans la carte « place disponible »
const note1 = await page.locator('.gal-card-wide .gal-note').first().textContent();
check('les deux images entrent en file', /2 fichier\(s\) en file/.test(note1 || ''), note1);

await page.getByRole('button', { name: /Retraiter/ }).click();
await page.waitForTimeout(4000);
const note2 = (await page.locator('.gal-card-wide .gal-note').first().textContent()) || '';
check('le retraitement annonce un poids réduit', /→ .*après retraitement/.test(note2), note2);
const log = (await page.locator('.gal-log').textContent()) || '';
check('le journal confirme les images prêtes', /Prêt : 2 image\(s\) à envoyer/.test(log), log.slice(-90));
const publish = page.getByRole('button', { name: /Publier sur le dépôt/ });
check('« Publier » devient disponible (des blobs existent)', await publish.isEnabled());
check('aucun jeton réel dans le code de la page', !/ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}/.test(await page.content()));

console.log('\n【 Mode liens externes et budget 】');
await page.getByRole('tab', { name: /Depuis des liens/ }).click();
const ta = page.locator('.gal-card-wide textarea');
check('le mode liens affiche sa zone de saisie', (await ta.count()) === 1);
await ta.fill('https://exemple.fr/affiches/un.png\nhttps://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrSt/view\npas un lien');
await page.getByRole('button', { name: /Ajouter les liens/ }).click();
await page.waitForTimeout(600);
const log2 = (await page.locator('.gal-log').textContent()) || '';
check('les liens sont retenus, la ligne invalide ignorée', /2 lien\(s\) ajouté\(s\), 1 ligne\(s\) ignorée\(s\)/.test(log2), log2.slice(-120));
check('le compteur distingue fichiers et liens', /2 lien\(s\) externe\(s\)/.test((await page.locator('.gal-card-wide .gal-note').last().textContent()) || ''));
check('le mode liens annonce un dépôt inchangé', /0 octet de plus dans le dépôt/.test(log2));
await page.getByRole('button', { name: /Publier sur le dépôt/ }).click();
await page.waitForTimeout(500);
check('sans jeton, la publication refuse et l’explique', /Jeton GitHub requis/.test((await page.locator('.gal-error').textContent().catch(() => '')) || ''));

console.log('\n【 Place disponible 】');
await page.getByRole('button', { name: /Vider la file/ }).click();
await page.waitForTimeout(400);
check('« Vider la file » vide bien la file', (await page.locator('.gal-log div').count()) === 0);
check('la carte de place demande le jeton avant de mentir', /Saisissez le jeton/.test((await page.locator('.gal-card').first().textContent()) || ''));

console.log('\n【 Utiliser une image publiée comme avatar de profil 】');
// Contexte neuf : addInitScript du contexte principal réécrirait le localStorage
// à chaque navigation et ferait passer une persistance réelle pour un échec.
const ctxAv = await browser.newContext({ viewport: { width: 1568, height: 860 } });
await ctxAv.addInitScript(() => {
  sessionStorage.setItem('orion.splash.seen', '1');
  sessionStorage.setItem('orion.gate.seen', '1');
});
const pageAv = await ctxAv.newPage();
pageAv.on('pageerror', (e) => errors.push(String(e)));
await pageAv.goto(new URL('profils', BASE).href, { waitUntil: 'domcontentloaded' });
await pageAv.waitForSelector('.pf-card-add', { timeout: 30000 });
await pageAv.locator('.pf-card-add').click();
await pageAv.waitForSelector('#pf-name', { timeout: 15000 });
await pageAv.fill('#pf-name', 'Galerie');
await pageAv.locator('.pf-avatar-btn').click();
await pageAv.waitForSelector('.av-overlay .av-src', { timeout: 15000 });

// Régression signalée par l'utilisateur : sur la banque Netflix, le bouton
// « Afficher plus » était sans effet (limit augmentait, les catégories restaient
// coupées à SECTION). Il doit réellement rendre plus de tuiles.
const avantNetflix = await pageAv.locator('.av-tile').count();
const btnNetflix = pageAv.locator('.av-more');
if (await btnNetflix.count()) {
  await btnNetflix.scrollIntoViewIfNeeded();
  await btnNetflix.click();
  await pageAv.waitForTimeout(800);
  const apresNetflix = await pageAv.locator('.av-tile').count();
  check('« Afficher plus » ajoute vraiment des avatars Netflix', apresNetflix > avantNetflix, `${avantNetflix} -> ${apresNetflix}`);
} else {
  check('rien n’est caché sur la banque Netflix', avantNetflix >= 1190, `${avantNetflix} tuiles`);
}

const onglet = pageAv.locator('.av-src', { hasText: 'Mes images publiées' });
check('le sélecteur propose « Mes images publiées »', await onglet.count() === 1);
const urlManifeste = new URL('data/gallery.json', BASE).href;
const total = await pageAv.evaluate(async (u) => (await (await fetch(u, { cache: 'no-store' })).json()).count, urlManifeste);
const nbOnglet = Number(((await onglet.textContent()) || '').replace(/\D+/g, ''));
check('l’onglet annonce le nombre d’images publiées', nbOnglet === total, `${nbOnglet} vs ${total}`);

await onglet.click();
await pageAv.waitForSelector(total > 0 ? '.av-tile' : '.av-none', { timeout: 20000 });
const tuiles = await pageAv.locator('.av-tile').count();
check('les images publiées s’affichent comme avatars', total === 0 || tuiles > 0,
  total === 0 ? 'manifeste local vide : rien à proposer, normal' : `${tuiles} tuile(s)`);
if (total > 0) {
  check('la première page couvre bien 240 images', tuiles >= Math.min(total, 240), `${tuiles} vs ${total}`);
  if (total > 240) {
    await pageAv.locator('.av-more').click();
    await pageAv.waitForTimeout(600);
    const plusDeTuiles = await pageAv.locator('.av-tile').count();
    check('« Afficher plus » atteint la suite du catalogue', plusDeTuiles >= Math.min(total, 480), `${plusDeTuiles} tuiles`);
  }
  await pageAv.waitForFunction(() => {
    const imgs = [...document.querySelectorAll('.av-tile img')];
    return imgs.some((e) => e.complete && e.naturalWidth > 0);
  }, null, { timeout: 20000 });
  const chargees = await pageAv.locator('.av-tile img').evaluateAll((els) => els.filter((e) => e.complete && e.naturalWidth > 0).length);
  check('les fichiers du dépôt s’affichent réellement en avatar', chargees > 0, `${chargees}/${tuiles}`);

  await pageAv.locator('.av-tile').first().click();
  await pageAv.locator('.av-overlay [aria-label="Fermer le sélecteur"]').click();
  await pageAv.waitForTimeout(500);
  const srcChoix = await pageAv.locator('.pf-avatar-btn img').getAttribute('src');
  check('l’avatar choisi pointe sur le fichier publié', /images\//.test(srcChoix || ''), String(srcChoix));

  await pageAv.getByRole('button', { name: /Terminé/ }).click();
  await pageAv.waitForTimeout(900);
  await pageAv.goto(new URL('profils', BASE).href, { waitUntil: 'domcontentloaded' });
  await pageAv.waitForSelector('.pf-grid .pf-avatar img', { timeout: 15000 });
  const srcFinal = await pageAv.locator('.pf-grid .pf-avatar img').evaluateAll((els) => els.map((e) => e.getAttribute('src')));
  check('l’image survit à l’enregistrement et au rechargement', srcFinal.some((u) => /images\//.test(u || '')), JSON.stringify(srcFinal));
}
await ctxAv.close();

console.log('\n【 Page publique 】');
await page.goto(new URL('galerie', BASE).href, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.gallery-page', { timeout: 30000 });
await page.waitForTimeout(900);
const galTxt = (await page.locator('.page-count').textContent()) || '';
check('la page Galerie répond sans erreur', /Aucune image|^0 image|image/.test(galTxt), galTxt);
check('aucune erreur JS sur les deux pages', errors.length === 0, errors.slice(0, 2).join(' | '));

await browser.close();
console.log(`\n${pass} réussis, ${fail} échoués (PNG de test : ${sizes.big} + ${sizes.small} octets)`);
process.exit(fail ? 1 : 0);
