/* eslint-disable no-console */
/**
 * Reproduit le scénario qui échouait en conditions réelles : DEUX publications
 * à moins de soixante secondes d'intervalle, depuis la même page, sur la même
 * branche. Avec la lecture de référence resservie depuis le cache HTTP de GitHub
 * (max-age=60), la seconde échoue en 422 « Update is not a fast forward ».
 *
 * Tout se passe sur une branche jetable : la branche servie n'est pas touchée.
 *
 *   GH_TOKEN=… node scripts/gallery-publish.mjs [url de base]
 */
import { mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';

const BASE = process.argv[2] || 'http://127.0.0.1:4173/';
const TOKEN = process.env.GH_TOKEN || '';
const PASS = process.env.GALLERY_PASS || 'galerie-orion-2027';
import { OWNER as OWNER_SITE } from './site.mjs';
const OWNER = OWNER_SITE;
const REPO = 'site-de-streaming';
const BRANCH = 'orion-test-publication';
const API = `https://api.github.com/repos/${OWNER}/${REPO}`;

if (!TOKEN) { console.log('GH_TOKEN manquant — test non joué.'); process.exit(0); }

let pass = 0;
let fail = 0;
const check = (label, cond, extra = '') => {
  if (cond) { pass += 1; console.log(`  ✓ ${label}`); }
  else { fail += 1; console.log(`  ✗ ${label} ${extra}`); }
};
const api = (path, init = {}) => fetch(`${API}${path}`, {
  ...init,
  headers: {
    Authorization: `Bearer ${TOKEN}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28',
    ...(init.body ? { 'Content-Type': 'application/json' } : {}),
  },
  cache: 'no-store',
});

// Branche jetable, à partir de celle qui est servie.
const base = await (await api('/git/ref/heads/gh-pages')).json();
await api(`/git/refs/heads/${BRANCH}`, { method: 'DELETE' }); // résidu d'une partie précédente
const created = await api('/git/refs', { method: 'POST', body: JSON.stringify({ ref: `refs/heads/${BRANCH}`, sha: base.object.sha }) });
check('branche de test créée', created.status === 201, `HTTP ${created.status}`);
const baseTree = (await (await api(`/git/trees/${BRANCH}?recursive=1`)).json()).tree || [];
const baseline = baseTree.filter((x) => x.path.startsWith('images/')).length;
// La branche part de la branche servie : le manifeste hérité compte déjà ce que le
// site publie. On compare à cette ligne de base, sinon le test compte faux.
const baseMan = baseTree.find((x) => x.path === 'data/gallery.json');
const baseCount = baseMan
  ? JSON.parse(Buffer.from((await (await api('/contents/data/gallery.json?ref=gh-pages')).json()).content, 'base64').toString()).count || 0
  : 0;
console.log(`     branche de test créée depuis gh-pages : ${baseline} image(s), ${baseCount} entrée(s) de manifeste déjà présentes`);

// Deux vignettes par passe, fabriquées à la volée.
const dir = '/tmp/gallery-publish-fixtures';
await mkdir(dir, { recursive: true });
// color est une chaîne « (r, g, b) » : une grille JS se sérialiserait sans parenthèses.
const makePng = (w, h, color, name) => execFileSync('python3', ['-c', `
from PIL import Image
Image.new('RGB', (${w}, ${h}), ${color}).save(${JSON.stringify(`${dir}/${name}`)})
`], { stdio: 'inherit' });

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1568, height: 900 } });
await ctx.addInitScript(() => {
  localStorage.setItem('orion.profiles.v1', JSON.stringify({ profiles: [{ id: '00000000-0000-4000-8000-0000000000aa', name: 'Alex', avatar: '43d08900-594c-11ed-b8c4-0ed5d266c077', kid: false }], current: '00000000-0000-4000-8000-0000000000aa' }));
  sessionStorage.setItem('orion.splash.seen', '1');
  sessionStorage.setItem('orion.gate.seen', '1');
});
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));

await page.goto(new URL('maj-galerie', BASE).href, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.gal-gate', { timeout: 45000 });
await page.fill('.gal-gate input[type=password]', PASS);
await page.click('.gal-gate button[type=submit]');
await page.waitForSelector('.gal-card-wide', { timeout: 15000 });

await page.locator('.gal-card', { hasText: 'Jeton GitHub' }).locator('input[type=password]').fill(TOKEN);
// On publie sur la branche jetable, jamais sur celle servie.
await page.locator('.gal-card', { hasText: 'Dépôt et rendu' }).locator('input').nth(2).fill(BRANCH);
const branchUsed = await page.locator('.gal-card', { hasText: 'Dépôt et rendu' }).locator('input').nth(2).inputValue();
check('la page publie bien sur la branche jetable', branchUsed === BRANCH, branchUsed);
await page.waitForTimeout(1500);

async function publishRound(n, tag) {
  if (await page.locator('.gal-log div').count() > 0) {
    await page.getByRole('button', { name: /Vider la file/ }).click();
    await page.waitForTimeout(300);
  }
  const files = [];
  for (let i = 1; i <= n; i += 1) {
    const name = `${tag}-${i}.png`;
    makePng(900, 600, `(${40 + i * 9}, 90, 160)`, name);
    files.push(`${dir}/${name}`);
  }
  await page.locator('.gal-pick input[type=file]').first().setInputFiles(files);
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: /Retraiter/ }).click();
  await page.waitForTimeout(2500);
  await page.getByRole('button', { name: /Publier sur le dépôt/ }).click();
  try {
    await page.waitForFunction(() => /manifeste publié/.test(document.querySelector('.gal-log')?.textContent || ''), null, { timeout: 150000 });
  } catch {
    const log = (await page.locator('.gal-log').textContent()) || '';
    const err = await page.locator('.gal-error').textContent().catch(() => '');
    return { ok: false, log: log.slice(-260), err: String(err) };
  }
  return { ok: true };
}

console.log('\n【 Première publication 】');
const r1 = await publishRound(2, 'p1');
check('première publication menée au bout', r1.ok, `${r1.err} ${r1.log}`);

console.log('\n【 Seconde publication, moins de 60 s après (le cas qui échouait) 】');
const start = Date.now();
const r2 = await publishRound(2, 'p2');
check('seconde publication menée au bout malgré la branche qui bouge', r2.ok, `${r2.err} ${r2.log}`);
console.log(`     intervalle entre les deux : ${Math.round((Date.now() - start) / 1000)} s après la première`);

const tree = await (await api(`/git/trees/${BRANCH}?recursive=1`)).json();
const imgs = (tree.tree || []).filter((x) => x.path.startsWith('images/'));
const man = (tree.tree || []).find((x) => x.path === 'data/gallery.json');
check('les quatre images sont dans le dépôt', imgs.length === baseline + 4, `${imgs.length} image(s), attendu ${baseline + 4}`);
const manifest = man ? JSON.parse(Buffer.from((await (await api(`/contents/data/gallery.json?ref=${BRANCH}`)).json()).content, 'base64').toString()) : null;
check('le manifeste reprend l’hérité et ajoute les quatre entrées', manifest && manifest.count === baseCount + 4, `attendu ${baseCount + 4}, lu ${manifest && manifest.count}`);

await api(`/git/refs/heads/${BRANCH}`, { method: 'DELETE' });
const served = await (await api('/git/ref/heads/gh-pages')).json();
check('la branche servie est restée intacte', served.object.sha === base.object.sha,
  `${served.object.sha.slice(0, 7)} au lieu de ${base.object.sha.slice(0, 7)}`);
check('aucune erreur JS pendant les publications', errors.length === 0, errors.slice(0, 2).join(' | '));

await browser.close();
console.log(`\n${pass} réussis, ${fail} échoués`);
process.exit(fail ? 1 : 0);
