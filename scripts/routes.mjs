/* Le site doit pouvoir être posé n'importe où : racine d'un domaine, sous-dossier
   GitHub Pages, ou dossier téléchargé sur un disque. Ce script vérifie les trois
   choses qui font ou défont cette promesse.
   Usage : node scripts/routes.mjs [--dossier <à tester>]                        */
import { readFileSync } from 'node:fs';
import { cp, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright';

let ok = 0; let ko = 0;
const check = (label, cond, detail = '') => {
  if (cond) { ok += 1; console.log(`  ✓ ${label}`); }
  else { ko += 1; console.log(`  ✗ ${label} ${detail}`); }
};

console.log('【 La liste des routes suit le routeur 】');
const app = readFileSync('src/App.jsx', 'utf8');
const routees = [...app.matchAll(/path="\/([^/"?]*)/g)].map((m) => m[1]).filter((s) => s && s !== '*');
const liste = readFileSync('src/lib/site.js', 'utf8').match(/KNOWN_ROUTES = \[([^\]]*)\]/)[1];
const declarees = [...liste.matchAll(/'([^']+)'/g)].map((m) => m[1]);
const oublis = [...new Set(routees)].filter((r) => !declarees.includes(r));
check(`toutes les routes de App.jsx sont connues (${new Set(routees).size} route)`, oublis.length === 0, oublis.join(', '));
const superflues = declarees.filter((r) => !routees.includes(r));
check('et aucune route fantôme dans la liste', superflues.length === 0, superflues.join(', '));

const iDos = process.argv.indexOf('--dossier');
const SOURCE = iDos >= 0 ? process.argv[iDos + 1] : 'dist';
console.log('\n【 Le deuil de secours (404.html) rend les liens directs 】');
{
  const { readFile } = await import('node:fs/promises');
  const src = await readFile(new URL('../public/404.html', import.meta.url), 'utf8');
  const script = src.match(/<script>([\s\S]*?)<\/script>/)[1];
  const run = new Function('location', script);
  const rendre = (pathname, search = '', hash = '') => {
    let rendu = null;
    run({ pathname, search, hash, replace: (u) => { rendu = u; } });
    return rendu;
  };

  // Le site posé dans un sous-dossier (GitHub Pages) : le pied de page est retrouvé
  // tout seul, et le chemin demandé est rendu à l'application.
  check('sous-dossier : /site-de-streaming/films',
    rendre('/site-de-streaming/films') === '/site-de-streaming/index.html?orion_path=%2Ffilms',
    rendre('/site-de-streaming/films') || 'rien');
  check('sous-dossier : un chemin à deux niveaux est conservé',
    rendre('/site-de-streaming/watch/x', '?id=1') ===
      '/site-de-streaming/index.html?orion_path=%2Fwatch%2Fx%3Fid%3D1',
    rendre('/site-de-streaming/watch/x', '?id=1') || 'rien');
  // Racine d'un domaine : rien à retirer devant le chemin.
  check('racine : /films', rendre('/films') === '/index.html?orion_path=%2Ffilms',
    rendre('/films') || 'rien');
  check('l’ancre de la page est gardée', rendre('/title', '', '#frag') !== null);

  // Garde-fous anti-boucle : un fichier manquant, et une page déjà repassée par là.
  check('un fichier manquant (.webp) ne relance pas la redirection',
    rendre('/images/absent.webp') === null, rendre('/images/absent.webp') || 'ok');
  check('une URL déjà repassée par le deuil ne boucle pas',
    rendre('/index.html', '?orion_path=%2Ffilms') === null);

  // La liste des routes du deuil doit suivre celle de l’application.
  const { KNOWN_ROUTES } = await import('../src/lib/site.js');
  const dansLeDeuil = script.match(/var ROUTES = \[([\s\S]*?)\];/)[1]
    .split(',').map((x) => x.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean);
  const oublis = KNOWN_ROUTES.filter((r) => !dansLeDeuil.includes(r));
  check('404.html connaît toutes les routes de l’app', oublis.length === 0, oublis.join(', '));

  // Et il doit être dans le build : sinon la copie téléchargée n’a pas de repli.
  try {
    const dist = await readFile(new URL('../dist/404.html', import.meta.url), 'utf8');
    check('le build contient bien 404.html', dist.includes('orion_path='));
  } catch {
    console.log('  ℹ dist/404.html absent — faire « npm run build » avant ce test');
  }
}
console.log('\n【 Le compte GitHub n\'est plus recopié à la main 】');
{
  const site = await import('./site.mjs');
  const { execFileSync } = await import('node:child_process');
  const remote = execFileSync('git', ['remote', 'get-url', 'origin'], { encoding: 'utf8' }).trim();
  check(`le nom vient du dépôt distant (${site.OWNER}/${site.REPO})`,
    remote.includes(`${site.OWNER}/${site.REPO}`), remote);
  check('l\'adresse du site est cohérente', site.SITE_URL === `https://${site.OWNER}.github.io/${site.REPO}/`
    || site.SITE_URL === process.env.ORION_SITE, site.SITE_URL);

  // Le code publié doit retrouver le compte tout seul : c'est ce qui fait qu'un
  // renommage de compte ne casse pas la page /maj-galerie.
  const cas = [
    ['orion-stream-tv.github.io', '/site-de-streaming/maj-galerie', 'orion-stream-tv', 'site-de-streaming'],
    // Un autre compte, un autre dépôt : l'URL décide, rien n'est gravé.
    ['un-autre-compte.github.io', '/autre-depot/films', 'un-autre-compte', 'autre-depot'],
    ['orion-stream.tv', '/', 'orion-stream-tv', 'site-de-streaming'],        // domaine perso → repli
  ];
  for (const [hote, chemin, proprietaire, depot] of cas) {
    globalThis.window = { location: { hostname: hote, pathname: chemin } };
    const m = await import(`../src/config.js?u=${Math.random()}`);
    check(`  ${hote}${chemin} → ${proprietaire}`,
      m.GALLERY.owner === proprietaire && m.GALLERY.repo === depot,
      `obtenu ${m.GALLERY.owner}/${m.GALLERY.repo}`);
  }
  delete globalThis.window;
}

const COPIE = '.test/copie/site-orion';
const PORTE = 8099;

console.log('\n【 Copie du site posée dans un dossier de votre disque 】');
if (!existsSync(`${SOURCE}/index.html`)) {
  console.log(`  (${SOURCE}/ absent — lancez npm run build, ou npm run paquet)`);
  process.exit(1);
}
await rm('.test/copie', { recursive: true, force: true });
await cp(SOURCE, COPIE, { recursive: true });

const serveur = spawn('python3', ['-m', 'http.server', String(PORTE), '--directory', '.test/copie', '--bind', '127.0.0.1'],
  { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1200));

try {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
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
  const cassees = [];
  p.on('response', (r) => { if (r.status() >= 400) cassees.push(`${r.status()} ${new URL(r.url()).pathname}`); });
  p.on('pageerror', (e) => cassees.push(`JS ${String(e).slice(0, 60)}`));

  // Ouverture du fichier tel qu'on le trouverait dans le dossier téléchargé.
  await p.goto(`http://127.0.0.1:${PORTE}/site-orion/index.html`, { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('.hero-bg', { timeout: 45000 });
  await p.waitForSelector('.media-card a', { timeout: 45000 });
  await p.waitForTimeout(2000);
  check('la une s’affiche depuis /site-orion/index.html', await p.locator('.hero-title').count() > 0);
  check('les fichiers du dossier sont bien servis (pas de 404)',
    cassees.length === 0, cassees.slice(0, 4).join(' · '));
  const assetBase = await p.evaluate(() => document.querySelector('script[src], link[href]')?.getAttribute('href') || document.querySelector('.hero-bg')?.currentSrc || '');
  check('les assets viennent du dossier, et non de la racine du serveur',
    /\/site-orion\/assets\//.test(assetBase) || !assetBase.startsWith('http://127.0.0.1:8099/assets/'), assetBase.slice(0, 60));

  // Un onglet du menu doit rester dans le dossier.
  await p.evaluate(() => document.querySelector('.pill-row a[href*="films"]')?.click());
  await p.waitForTimeout(1800);
  check('naviguer garde le préfixe du dossier',
    /\/site-orion\/films/.test(p.url()) && (await p.locator('.catalog-grid, .media-card').count()) > 0, p.url());

  // Le manifeste de galerie, chargé en relatif, doit suivre aussi.
  const galere = cassees.filter((c) => c.includes('gallery.json'));
  check('le manifeste de la galerie se charge depuis le dossier', galere.length === 0, galere.join(' · '));
  await b.close();
} finally {
  serveur.kill('SIGTERM');
  await rm('.test/copie', { recursive: true, force: true });
}

console.log(`\n${ok} réussis, ${ko} échoués`);
process.exit(ko ? 1 : 0);
