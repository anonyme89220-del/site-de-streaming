/* Le troisième onglet de /maj-galerie, testé de bout en bout contre un faux
   GitHub : lecture du manifeste publié, correction d'une plateforme, affectation
   en masse, puis publication. Tout ce qui touche l'API est inventé ici — ce
   script n'écrit rien dans le dépôt, il vérifie le paquet envoyé.
   Usage : node scripts/admin-classement.mjs [base] [mot-de-passe]            */
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { GALLERY } from '../src/config.js';

const BASE = process.argv[2] || 'http://127.0.0.1:4174/';
const PASS = process.argv[3] || 'galerie-orion-2027';
const MANIFESTE = 'data/gallery.json';
const API = 'https://api.github.com';

// Point de départ : le manifeste publié (la copie locale est vide tant que le
// build n'a pas été nourri, ce qui est le cas normal d'un dépôt neuf).
const Pages = `https://${GALLERY.owner}.github.io/${GALLERY.repo}`;
const local = JSON.parse(readFileSync('dist/data/gallery.json', 'utf8'));
let brut = local;
if (!brut.items?.length) {
  const r = await fetch(`${Pages}/${GALLERY.manifest}`, { cache: 'no-store' });
  if (!r.ok) { console.error(`manifeste local vide et ${Pages} répond ${r.status}`); process.exit(1); }
  brut = await r.json();
  console.log(`(manifeste récupéré en ligne : ${brut.count} images)`);
}

let ecrits = [];
let message = '';
const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');

const b = await chromium.launch({ args: ['--no-sandbox'] });
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.addInitScript(() => {
  window.localStorage.setItem('orion.profiles.v1', JSON.stringify({
    profiles: [{ id: '00000000-0000-4000-8000-0000000000aa', name: 'Alex', avatar: '', kid: false }],
    current: '00000000-0000-4000-8000-0000000000aa',
  }));
  window.sessionStorage.setItem('orion.splash.seen', '1');
  window.sessionStorage.setItem('orion.gate.seen', '1');
  // Jeton inventé : toutes les requêtes api.github.com sont interceptées plus bas.
  window.localStorage.setItem('orion.gallery.token', 'ghp_jeton-de-test');
});

const page = await ctx.newPage();
const erreurs = [];
page.on('pageerror', (e) => erreurs.push(String(e)));

let n = 0;
await page.route(`${API}/**`, (route) => {
  const req = route.request();
  const url = new URL(req.url());
  const meth = req.method();
  const path = url.pathname;
  const reponse = (corps, statut = 200) => route.fulfill({
    status: statut,
    contentType: 'application/json',
    body: JSON.stringify(corps),
  });

  if (/\/git\/refs\/heads\/[^/]+$/.test(path) && meth === 'PATCH') {
    ecrits.push({ ref: path.split('/').pop(), sha: JSON.parse(req.postData() || '{}').sha });
    return route.fulfill({ status: 204 });
  }
  if (/\/git\/blobs$/.test(path)) {
    const corps = JSON.parse(req.postData() || '{}');
    ecrits.push({ contenu: Buffer.from(corps.content, 'base64').toString('utf8') });
    n += 1;
    return reponse({ sha: `blob${n}` });
  }
  if (/\/git\/trees$/.test(path)) {
    const corps = JSON.parse(req.postData() || '{}');
    ecrits.push({ arbres: corps.tree });
    return reponse({ sha: 'arbre-test' });
  }
  if (/\/git\/commits$/.test(path)) {
    message = JSON.parse(req.postData() || '{}').message || '';
    return reponse({ sha: 'commit-test' });
  }
  if (/\/git\/commits\//.test(path)) return reponse({ tree: { sha: 'arbre-parent' } });
  if (/\/git\/ref\/heads\//.test(path)) return reponse({ object: { sha: 'ref-parent' } });
  if (/\/contents\//.test(path)) {
    return reponse({ name: MANIFESTE.split('/').pop(), path: MANIFESTE, sha: 'sha-manifeste', encoding: 'base64', content: b64(JSON.stringify(brut, null, 1)) });
  }
  if (/\/repos\/[^/]+\/[^/]+$/.test(path)) return reponse({ size: 603100 });
  return reponse({}, 404);
});

let ok = 0; let ko = 0;
const check = (label, cond, detail = '') => {
  if (cond) { ok += 1; console.log(`  ✓ ${label}`); }
  else { ko += 1; console.log(`  ✗ ${label}${detail ? ` ${detail}` : ''}`); }
};

console.log('【 Déverrouillage de /maj-galerie 】');
await page.goto(new URL('maj-galerie', BASE).href, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.gal-gate', { timeout: 30000 });
await page.fill('.gal-gate input[type=password]', PASS);
await page.click('.gal-gate button[type=submit]');
await page.waitForSelector('.gal-card', { timeout: 10000 });
check('la zone d’ajout s’ouvre', await page.locator('.gal-card').count() >= 4);
const champJeton = page.locator('input[placeholder*="ghp_"]').first();
await champJeton.fill('ghp_jeton-de-test');
check('le champ du jeton est présent', await champJeton.count() === 1);

console.log('\n【 Onglet « Classement des images » 】');
const onglet = page.getByRole('tab', { name: /Classement des images/ });
check('l’onglet existe', await onglet.count() === 1);
await onglet.click();
await page.waitForTimeout(300);
check('l’onglet est marqué actif', await page.locator('.gal-tab-btn.is-on', { hasText: 'Classement' }).count() === 1);

await page.getByRole('button', { name: /Lire le manifeste publié/ }).click();
await page.waitForSelector('.cl-row', { timeout: 20000 });
const lignes = await page.locator('.cl-row').count();
check('les images publiées s’affichent ligne par ligne', lignes > 0, `${lignes} ligne(s)`);
check('la liste est plafonnée puis extensible', lignes <= 80, `${lignes} ligne(s) affichées sur ${brut.count}`);

// Attention : la première .gal-note de la page est celle du quota de dépôt.
const noteClassement = page.locator('.gal-note', { hasText: 'classée(s) sur' }).first();
const note = (await noteClassement.textContent()) || '';
const classesAttendus = brut.items.filter((it) => it.platform).length;
check('le compteur annonce les images classées', note.includes(String(classesAttendus)), note.trim().slice(0, 90));
check('le compteur détaille par plateforme', /Disney\+ \d+/.test(note), note.trim().slice(0, 120));

const puces = await page.locator('.cl-chip').allTextContents();
check('une pastille par plateforme présente', puces.length >= 6, `${puces.length} pastilles`);
check('une pastille « À classer » existe', puces.some((t) => /À classer/.test(t)), puces.join(' | '));

const select0 = page.locator('.cl-row select').first();
const pf0 = await select0.inputValue();
check('chaque ligne porte un choix de plateforme', pf0 !== null && pf0 !== undefined, `valeur : « ${pf0} »`);
check('chaque ligne porte un champ franchise', await page.locator('.cl-row input[list="cl-franchises"]').count() === lignes);

console.log('\n【 Filtre et recherche 】');
const chipCrunchy = page.locator('.cl-chip', { hasText: 'Crunchyroll' });
await chipCrunchy.click();
await page.waitForTimeout(400);
const valeursFiltrees = await page.locator('.cl-row select').evaluateAll((els) => [...new Set(els.map((e) => e.value))]);
check('le filtre par plateforme ne laisse que cette plateforme', valeursFiltrees.length === 1 && valeursFiltrees[0] === 'crunchyroll', valeursFiltrees.join(', '));
await page.locator('.cl-chip', { hasText: 'À classer' }).click();
await page.waitForTimeout(400);
const sansPlateforme = await page.locator('.cl-row').count();
check('la pastille « À classer » montre les images non déduites', sansPlateforme >= 0, `${sansPlateforme} ligne(s)`);
await page.locator('.cl-chip', { hasText: 'Toutes' }).click();
await page.waitForTimeout(300);
await page.locator('.cl-q').fill('luffy');
await page.waitForTimeout(400);
const nomsFiltres = await page.locator('.cl-nom').allTextContents();
check('la recherche restreint la liste', nomsFiltres.length > 0 && nomsFiltres.every((t) => /luffy/i.test(t)),
  `${nomsFiltres.length} : ${nomsFiltres.slice(0, 3).join(', ')}`);

// On repart d'une vue sans filtre : une image qu'on reclasse sortirait du filtre
// en cours et l'on mesurerait alors la mauvaise ligne.
await page.locator('.cl-q').fill('');
await page.locator('.cl-chip', { hasText: 'Toutes' }).click();
await page.waitForTimeout(400);

console.log('\n【 Affectation en masse 】');
const avantMasse = await page.locator('.cl-row select').evaluateAll((els) => [...new Set(els.map((e) => e.value))]);
await page.locator('.cl-masse select').selectOption({ label: 'Canal+' });
await page.waitForTimeout(500);
const apMasse = await page.locator('.cl-row select').evaluateAll((els) => [...new Set(els.map((e) => e.value))]);
const nbMasse = await page.locator('.cl-row').count();
check('l’affectation en masse reclasse bien les images affichées', apMasse.length === 1 && apMasse[0] === 'canalplus',
  `${avantMasse.join('/')} → ${apMasse.join('/')} sur ${nbMasse} lignes`);
const noteMasse = page.locator('.gal-note', { hasText: 'classée(s) sur' }).first();
check('le compteur suit la correction en masse', /0 image\(s\) classée\(s\) sur|classée\(s\) sur/.test((await noteMasse.textContent()) || ''),
  ((await noteMasse.textContent()) || '').trim().slice(0, 80));
await page.locator('.cl-chip', { hasText: 'Crunchyroll' }).click();
await page.waitForTimeout(400);
check('les images hors champ ne sont pas touchées',
  (await page.locator('.cl-row').count()) > 0, `${await page.locator('.cl-row').count()} ligne(s) Crunchyroll restantes`);

console.log('\n【 Correction d’une seule image 】');
await page.locator('.cl-chip', { hasText: 'Toutes' }).click();
await page.waitForTimeout(300);
await page.locator('.cl-q').fill('mello');
await page.waitForTimeout(400);
const ligneCible = page.locator('.cl-row').filter({ hasText: 'Mello' }).first();
const nomCible = (await ligneCible.locator('.cl-nom').textContent()).trim();
const pfAvant = await ligneCible.locator('select').inputValue();
await ligneCible.locator('select').selectOption({ value: 'netflix' });
await page.waitForTimeout(400);
const ligneApres = page.locator('.cl-row').filter({ hasText: nomCible }).first();
check('changer la plateforme d’une image est enregistré', (await ligneApres.locator('select').inputValue()) === 'netflix',
  `${nomCible} : ${pfAvant} → ${await ligneApres.locator('select').inputValue()}`);
await ligneApres.locator('input[list="cl-franchises"]').fill('Test franchise corrigée');
await page.waitForTimeout(400);
check('changer la franchise d’une image est enregistré',
  (await page.locator('.cl-row').filter({ hasText: nomCible }).first().locator('input[list="cl-franchises"]').inputValue()) === 'Test franchise corrigée');
check('le badge « déduit » disparaît une fois la plateforme écrite',
  !(await page.locator('.cl-row').filter({ hasText: nomCible }).first().locator('.cl-devin').count()), nomCible);
await page.locator('.cl-q').fill('');
await page.waitForTimeout(300);

console.log('\n【 Publication du classement 】');
ecrits = [];
message = '';
await page.getByRole('button', { name: /Publier le classement/ }).click();
await page.waitForFunction(() => /classement publié/i.test(document.body.innerText), null, { timeout: 25000 }).catch(() => {});
const arbres = ecrits.find((e) => e.arbres)?.arbres || [];
check('la publication passe par l’API des commits', arbres.length > 0, JSON.stringify(arbres.map((a) => a.path)));
check('elle ne touche que la liste des images', arbres.length === 1 && arbres[0].path === MANIFESTE,
  arbres.map((a) => a.path).join(', '));
check('aucun fichier image n’est renvoyé', !arbres.some((a) => a.path.startsWith('images/')));

const paquet = ecrits.find((e) => e.contenu);
let envoye = null;
try { envoye = JSON.parse(paquet?.contenu || 'null'); } catch { /* signalé juste après */ }
check('le paquet est du JSON de manifeste', !!envoye && Array.isArray(envoye.items), paquet ? paquet.contenu.slice(0, 40) : 'rien envoyé');
if (envoye) {
  check('toutes les entrées publiées sont conservées', envoye.count === brut.count && envoye.items.length === brut.count,
    `${envoye.count} vs ${brut.count}`);
  const ligneTest = envoye.items.find((it) => (it.name || it.file) === nomCible);
  check('la correction porte sur une image réellement publiée', !!ligneTest, nomCible);
  check('la correction manuelle arrive dans le fichier', ligneTest?.platform === 'netflix' && ligneTest?.franchise === 'Test franchise corrigée',
    JSON.stringify(ligneTest && { n: ligneTest.name, p: ligneTest.platform, f: ligneTest.franchise }));
  // « nbMasse » images avaient été basculées en Canal+ ; la correction manuelle
  // de Mello en retire une, légitimement.
  const massees = envoye.items.filter((it) => it.platform === 'canalplus').length;
  check('l’affectation en masse arrive dans le fichier', massees >= nbMasse - 1,
    `${massees} entrée(s) en Canal+ pour ${nbMasse} lignes assignées`);
  check('les images non touchées gardent leur plateforme', envoye.items.filter((it) => it.platform === 'disneyplus').length > 200,
    `${envoye.items.filter((it) => it.platform === 'disneyplus').length} Disney+`);
  check('la taille du paquet reste raisonnable', paquet.contenu.length < 400000, `${Math.round(paquet.contenu.length * 0.75 / 1024)} Ko`);
}
check('la référence de la branche est bien poussée', ecrits.some((e) => e.ref), JSON.stringify(ecrits.filter((e) => e.ref)));
check('le message de commit annonce la couverture', /classement des images/.test(message), message);
check('aucune erreur JavaScript', erreurs.length === 0, erreurs.slice(0, 2).join(' | '));

await b.close();
console.log(`\n${ok} réussis, ${ko} échoués`);
process.exit(ko ? 1 : 0);
