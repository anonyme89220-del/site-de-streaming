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
  // Les images publiées doivent arriver classées par plateforme, puis par franchise.
  const puces = await pageAv.locator('.av-cats .av-cat').allTextContents();
  const pucesNettes = puces.map((t) => t.replace(/\s+\d+$/, '').trim());
  const attendues = ['Disney+', 'Crunchyroll', 'Prime Video', 'Netflix'];
  check('l’onglet expose des pastilles de plateformes', attendues.every((p2) => pucesNettes.includes(p2)),
  pucesNettes.join(' | '));
  const compteCrunchy = Number((puces.find((t) => /^Crunchyroll/.test(t.trim())) || '').replace(/\D+/g, ''));
  const attenduCrunchy = await pageAv.evaluate(async (u) => {
  const d = await (await fetch(u, { cache: 'no-store' })).json();
  return d.items.filter((it) => it.platform === 'crunchyroll').length;
  }, urlManifeste);
  check('la pastille Crunchyroll annonce le vrai compte', compteCrunchy === attenduCrunchy && compteCrunchy > 100,
  `${compteCrunchy} vs ${attenduCrunchy}`);
  await pageAv.locator('.av-cat', { hasText: 'Crunchyroll' }).click();
  await pageAv.waitForTimeout(700);
  const tuilesCrunchy = await pageAv.locator('.av-tile').count();
  check('filtrer sur une plateforme restreint la grille', tuilesCrunchy > 0 && tuilesCrunchy <= compteCrunchy,
  `${tuilesCrunchy} tuiles`);
  const series = await pageAv.locator('.av-select option').allTextContents();
  check('le second niveau propose les franchises', /One Piece|Naruto|Solo Leveling/.test(series.join(', ')),
  series.slice(0, 6).join(' | '));
  const sections = await pageAv.locator('.av-sec-head').allTextContents();
  check('une plateforme choisie range les images par franchise',
    sections.length > 1 && /One Piece|Naruto|Solo Leveling|Demon Slayer/i.test(sections.join(' ')),
    `${sections.length} section(s) : ${sections.slice(0, 4).join(', ')}`);
  await pageAv.locator('.av-cat', { hasText: 'Toutes' }).click();
  await pageAv.waitForTimeout(600);
  const aPlat = await pageAv.locator('.av-sec-head').allTextContents();
  check('la vue d’ensemble est groupée par plateforme',
    ['Disney+', 'Crunchyroll', 'Netflix'].every((p3) => aPlat.some((h) => h.includes(p3))),
    aPlat.slice(0, 5).join(', '));
  await pageAv.locator('.av-cat', { hasText: 'Toutes' }).click();
  await pageAv.waitForTimeout(700);

  if (total > 240) {
    await pageAv.locator('.av-more').click();
    await pageAv.waitForTimeout(600);
    const plusDeTuiles = await pageAv.locator('.av-tile').count();
    check('« Afficher plus » atteint la suite du catalogue', plusDeTuiles >= Math.min(total, 480), `${plusDeTuiles} tuiles`);
  }
  // Les 659 fichiers ne vivent que sur la branche gh-pages : un build local peut
  // fort logiquement répondre 404. On n'exige des pixels que là où le fichier
  // existe vraiment — sinon la vérification passerait en trompant tout le monde.
  const dispo = await pageAv.evaluate(async () => {
    const img = document.querySelector('.av-tile img');
    if (!img) return 'aucune tuile';
    const url = img.currentSrc || img.getAttribute('src');
    // Un serveur de prévisualisation renvoie index.html (200) sur les chemins
    // inconnus : seul le type du contenu dit si le fichier image existe.
    try {
      const r = await fetch(url, { cache: 'no-store' });
      const type = r.headers.get('content-type') || '';
      return `${r.status} ${type.split(';')[0]}`;
    } catch { return 'réseau'; }
  });
  if (/^200 image\//.test(dispo)) {
    await pageAv.waitForFunction(() => {
      const imgs = [...document.querySelectorAll('.av-tile img')];
      return imgs.some((e) => e.complete && e.naturalWidth > 0);
    }, null, { timeout: 20000 });
    const chargees = await pageAv.locator('.av-tile img').evaluateAll((els) => els.filter((e) => e.complete && e.naturalWidth > 0).length);
    check('les fichiers du dépôt s’affichent réellement en avatar', chargees > 0, `${chargees}/${tuiles}`);
  } else {
    console.log(`  · pixels non contrôlés ici : l’image répond ${dispo} (build local sans les fichiers publiés)`);
  }

  // Le profil n'est écrit qu'au clic sur « Terminé » : on lit après, pas avant.
  await pageAv.locator('.av-tile').first().click();
  await pageAv.waitForTimeout(400);
  await pageAv.locator('.av-overlay [aria-label="Fermer le sélecteur"]').click();
  await pageAv.getByRole('button', { name: /Terminé/ }).click();
  await pageAv.waitForTimeout(900);
  const valeur = await pageAv.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('orion.profiles.v1') || '{}');
    const p2 = (d.profiles || []).find((x) => x.id === d.current) || {};
    return p2.avatar || '';
  });
  check('le choix est mémorisé comme un fichier publié', /^images\//.test(valeur), valeur || '(aucune valeur)');

  await pageAv.goto(new URL('profils', BASE).href, { waitUntil: 'domcontentloaded' });
  if (/^200 image\//.test(dispo)) {
    await pageAv.waitForSelector('.pf-grid .pf-avatar img', { timeout: 15000 });
    const srcFinal = await pageAv.locator('.pf-grid .pf-avatar img').evaluateAll((els) => els.map((e) => e.getAttribute('src')));
    check('l’image survit à l’enregistrement et au rechargement', srcFinal.some((u) => /images\//.test(u || '')), JSON.stringify(srcFinal));
  } else {
    const relue = await pageAv.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('orion.profiles.v1') || '{}');
      const p2 = (d.profiles || []).find((x) => x.id === d.current) || {};
      return p2.avatar || '';
    });
    check('la valeur survit à l’enregistrement et au rechargement', relue === valeur, `${relue} vs ${valeur}`);
  }
}
await ctxAv.close();

console.log('\n【 Page publique 】');
await page.goto(new URL('galerie', BASE).href, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.gallery-page', { timeout: 30000 });
await page.waitForTimeout(900);
const galTxt = (await page.locator('.page-count').textContent()) || '';
check('la page Galerie répond sans erreur', /Aucune image|^0 image|image/.test(galTxt), galTxt);
check('aucune erreur JS sur les deux pages', errors.length === 0, errors.slice(0, 2).join(' | '));

console.log('\n【 Accueil : rangée « Tout juste ajouté » 】');
{
  const ctxHome = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctxHome.addInitScript(() => {
    window.localStorage.setItem('orion.profiles.v1', JSON.stringify({
      profiles: [{ id: '00000000-0000-4000-8000-0000000000aa', name: 'Alex', avatar: '', kid: false }],
      current: '00000000-0000-4000-8000-0000000000aa',
    }));
    window.sessionStorage.setItem('orion.splash.seen', '1');
    window.sessionStorage.setItem('orion.gate.seen', '1');
  });
  const pageHome = await ctxHome.newPage();
  pageHome.on('pageerror', (e) => errors.push(String(e)));
  await pageHome.goto(new URL('.', BASE).href, { waitUntil: 'domcontentloaded' });
  await pageHome.waitForSelector('#rows', { timeout: 30000 });
  await pageHome.waitForTimeout(1500);
  const pucesHome = await pageHome.locator('.yl-gal').count();
  if (total > 0) {
    check('la rangée « Tout juste ajouté » apparaît avec les images publiées', pucesHome === 1, `${pucesHome}`);
    const pastilles = await pageHome.locator('.yl-gal-rail img').count();
    check('elle montre les dernières images ajoutées', pastilles > 0 && pastilles <= 10, `${pastilles} pastille(s)`);
    const srcs = await pageHome.locator('.yl-gal-rail img').evaluateAll((els) => els.map((e) => e.getAttribute('src') || ''));
    check('elles pointent sur les fichiers publiés du dépôt', srcs.every((u) => u.includes('images/')), srcs[0] || '');
    const lien = await pageHome.locator('.yl-gal-more').getAttribute('href');
    check('la rangée renvoie bien vers la galerie', /galerie/.test(lien || ''), lien);
  } else {
    check('sans images publiées, la rangée ne s’invente pas', pucesHome === 0, `${pucesHome}`);
  }
  await ctxHome.close();
}

await browser.close();
console.log(`\n${pass} réussis, ${fail} échoués (PNG de test : ${sizes.big} + ${sizes.small} octets)`);
process.exit(fail ? 1 : 0);
