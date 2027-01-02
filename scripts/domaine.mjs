/* Vérifie qu'un nom de domaine sert bien le site, de bout en bout : DNS, HTTPS,
   fichier publié, application qui démarre, liens profonds, et l'ancienne adresse
   GitHub qui continue de répondre.
   Usage : node scripts/domaine.mjs domaine.tld                                */
import { promises as dns } from 'node:dns';
import { chromium } from 'playwright';

const SANS_DNS = process.argv.includes('--sans-dns');
let DOMAINE = (process.argv[2] || '').replace(/^https?:\/\//, '').replace(/\/+$/, '');
// Sans argument, on vérifie l'adresse actuelle du site : le test sert aussi de
// contrôle rapide après un déploiement (et après un renommage de compte).
{
  const u = new URL(SITE_URL);
  if (!DOMAINE || DOMAINE.startsWith('--')) DOMAINE = u.host + (u.pathname !== '/' ? u.pathname : '');
}
// Un hôte peut porter un chemin (« hôte.github.io/site-de-streaming ») : c'est le
// cas du site avant l'achat d'un domaine, et cela permet de tester la chaîne.
const HOST = DOMAINE.split('/')[0];
const CHEMIN = DOMAINE.includes('/') ? `/${DOMAINE.split('/').slice(1).join('/')}`.replace(/\/+$/, '') : '';
import { PAGES_HOST, REPO, SITE_URL } from './site.mjs';
const ANCIEN = `${PAGES_HOST}/${REPO}`;
const IPS_PAGES = ['185.199.108.153', '185.199.109.153', '185.199.110.153', '185.199.111.153'];

if (!DOMAINE) {
  console.error('Usage : node scripts/domaine.mjs [domaine.tld] [--sans-dns]');
  process.exit(2);
}

let ok = 0; let ko = 0; const sauts = [];
const check = (label, cond, detail = '') => {
  if (cond) { ok += 1; console.log(`  ✓ ${label}`); }
  else { ko += 1; console.log(`  ✗ ${label} ${detail}`); }
};

console.log(`【 ${DOMAINE} 】`);

console.log('\n--- DNS ---');
if (SANS_DNS) console.log('  ℹ vérifications DNS court-circuitées (--sans-dns)');
let adresses = [];
if (SANS_DNS) { console.log('  ℹ pointage GitHub Pages non vérifié (--sans-dns)'); }
try {
  if (SANS_DNS) throw { code: 'ignore' };
  adresses = await dns.resolve4(HOST);
  check(`le domaine répond (${adresses.join(', ')})`, adresses.length > 0);
  const bon = adresses.filter((a) => IPS_PAGES.includes(a));
  check('il pointe vers GitHub Pages', bon.length > 0,
    `aucune des 4 adresses attendues (185.199.108.153, .109, .110, .111)`);
} catch (e) {
  if (e?.code === 'ignore') console.log('  ℹ adresse A non vérifiée');
  else check('le domaine a une adresse IP', false,
    `${e.code || e.message} — enregistrements A pas encore en place (ou pas encore propagés)`);
}
try {
  if (SANS_DNS) throw new Error('ignore');
  const v6 = await dns.resolve6(HOST).catch(() => []);
  console.log(`  ℹ IPv6 : ${v6.length ? v6.join(', ') : 'aucun AAAA (facultatif)'}`);
} catch { /* pas d'IPv6, ou vérification court-circuitée */ }
try {
  if (SANS_DNS) throw new Error('ignore');
  const www = await dns.resolveCname(`www.${HOST}`).catch(() => []);
  console.log(`  ℹ www.${HOST} → ${www.join(', ') || 'rien (facultatif)'}`);
} catch { /* facultatif */ }

console.log('\n--- HTTPS et fichier publié ---');
const titre = async (url, { suivre = true } = {}) => {
  try {
    // suivre=false : on veut VOIR la redirection, pas la suivre jusqu'au 200 final.
    const r = await fetch(url, { redirect: suivre ? 'follow' : 'manual' });
    const corps = suivre ? await r.text() : '';
    return { code: r.status, final: r.url, cible: r.headers.get('location') || '', corps };
  } catch (e) { return { code: 0, final: url, cible: '', corps: '', erreur: e.message }; }
};
const racine = await titre(`https://${DOMAINE}${CHEMIN ? '' : '/'}`);
check('https répond', racine.code === 200, `code ${racine.code}${racine.erreur ? ` · ${racine.erreur.slice(0, 60)}` : ''}`);
check('c\'est bien ORION qui est servi', /<title>[^<]*ORION/i.test(racine.corps) || /id="root"/.test(racine.corps),
  racine.corps.slice(0, 70).replace(/\n/g, ' '));
const feuille = racine.corps.match(/assets\/index-[A-Za-z0-9_-]+\.js/)?.[0];
check('le paquet du site est chargé depuis le domaine', !!feuille, 'aucun assets/index-*.js dans le HTML');
const canonique = racine.corps.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
// Le lien canonique n'existe que lorsqu'un domaine a été déclaré au déploiement
// (--cname). Sur l'adresse github.io, son absence est le comportement attendu.
if (CHEMIN) {
  console.log(`  ℹ lien canonique : ${canonique || 'absent — normal sans domaine déclaré'}`);
} else {
  check('le lien canonique désigne le domaine', canonique === `https://${DOMAINE}/`, canonique || 'absent');
}
const http = await titre(`http://${DOMAINE}${CHEMIN ? '' : '/'}`, { suivre: false });
check('http redirige vers https', http.code >= 300 && http.code < 400 && (http.cible || '').startsWith('https://'),
  `${http.code} → ${http.cible || http.final}`);

console.log('\n--- L\'application démarre-t-elle vraiment ? ---');
if (racine.code === 200) {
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
  const cassees = []; const erreurs = [];
  p.on('response', (r) => { if (r.status() >= 400) cassees.push(`${r.status()} ${new URL(r.url()).pathname}`); });
  p.on('pageerror', (e) => erreurs.push(String(e).slice(0, 70)));
  await p.goto(`https://${DOMAINE}`, { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('.hero-title', { timeout: 45000 }).catch(() => {});
  await p.waitForTimeout(4000);
  check('la une s\'affiche', (await p.locator('.hero-title').count()) > 0);
  check('les rangées de titres aussi', (await p.locator('.media-card a').count()) > 5,
    `${await p.locator('.media-card a').count()} carte(s)`);
  check('aucune ressource en erreur', cassees.length === 0, cassees.slice(0, 3).join(' · '));
  check('aucune erreur JavaScript', erreurs.length === 0, erreurs.slice(0, 2).join(' · '));
  // Liens profonds : c'est là qu'un domaine mal réglé tombe (le serveur ne connaît
  // pas les routes de l'application, il doit renvoyer 404.html).
  await p.goto(`https://${HOST}${CHEMIN}/films`, { waitUntil: 'domcontentloaded' }).catch(() => {});
  await p.waitForTimeout(5000);
  check('un lien profond (/films) fonctionne', /\/films/.test(p.url()) && (await p.locator('.media-card').count()) > 0,
    `${p.url()} · ${await p.locator('.media-card').count()} carte(s)`);
  const url = await p.evaluate(() => location.origin + location.pathname);
  sauts.push(url);
  check('l\'adresse reste sur le domaine (pas de retour à github.io)',
    url.startsWith(`https://${DOMAINE}`), url);
  await ctx.close(); await b.close();
}

console.log('\n--- L\'ancienne adresse ---');
const vieux = await titre(`https://${ANCIEN}/`);
check(`https://${ANCIEN} continue de répondre`, vieux.code === 200, `code ${vieux.code}`);

console.log(`\n${ok} réussis, ${ko} échoués`);
if (ko && !SANS_DNS) {
  console.log('\nSi le DNS est en défaut : les enregistrements A (185.199.108.153, .109, .110, .111)');
  console.log('vont chez l\'acheteur du domaine, pas chez GitHub. La propagation prend de 5 minutes à quelques heures.');
  if (/\.github\.io(\/|$)/i.test(DOMAINE)) {
    console.log('(Le nom testé est une adresse GitHub Pages : le DNS est déjà bon — un échec ici\n   viendrait du chemin ou de la branche publiée, pas du domaine.)');
  } else {
    console.log(`Ensuite : GITHUB_TOKEN=… bash scripts/deploy-pages.sh ${REPO} gh-pages --cname ${DOMAINE} --je-confirme-le-domaine`);
    console.log('(sans --je-confirme-le-domaine, le déploiement refuse : le domaine doit déjà pointer)');
  }
}
process.exit(ko ? 1 : 0);
