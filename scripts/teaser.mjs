/* Tournage de la vidéo d'annonce : capture RÉELLE du site, plan par plan.
   Chaque plan est tourné dans son propre contexte de navigation (propre, isolé,
   et ça ne peut pas faire tomber les plans suivants), avec un bandeau de
   sous-titre injecté dans la page — donc filmé, pas collé après coup.

   Sorties : capture/teaser/vids/plan-XX-<id>.webm
             capture/teaser/cartes/carte-*.png
             capture/teaser/plan.json (durées + temps de début, pour le montage)

   Usage : node scripts/teaser.mjs [--adresse URL] [--plans accueil,rails] [--sans-cartes] */
import { mkdirSync, writeFileSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';

const ADRESSE = argvVal('--adresse')
  || process.env.ORION_SITE
  || 'https://orion-stream-tv.github.io/site-de-streaming/';

const DOSSIER = join(new URL('..', import.meta.url).pathname, 'capture', 'teaser');
const VIDS = join(DOSSIER, 'vids');
const DOSSIER_CARTES = join(DOSSIER, 'cartes');
mkdirSync(VIDS, { recursive: true });
mkdirSync(DOSSIER_CARTES, { recursive: true });

const LARGEUR = 1280;
const HAUTEUR = 720;

/* ------------------------------------------------------------------ le plan */
/* duree = durée montée (s). Le tournage prend plus large : le montage taille.  */
export const PLAN = [
  { carte: 'ouverture', duree: 3.6, voix: 'ORION ouvre ses portes.' },
  { id: 'accueil', route: '/', duree: 9.5, titre: 'Tout ton catalogue, une seule adresse',
    sousTitre: 'Films · Séries · Animés · Dessins animés · Documentaires' },
  { id: 'rails', route: '/', duree: 8.5, action: 'rails', titre: 'Des rangées pour chaque envie',
    sousTitre: 'Par humeur · par genre · par plateforme · et une surprise' },
  { id: 'films', route: '/films', duree: 6.5, action: 'grille', titre: 'Côté films',
    sousTitre: 'Des filtres par genre, par année, par plateforme' },
  { id: 'series', route: '/series', duree: 6.5, action: 'grille', titre: 'Côté séries',
    sousTitre: 'Saisons · épisodes · notes · aperçus' },
  { id: 'sagas', route: '/sagas', duree: 7.5, action: 'sagas', titre: 'Les sagas réunies',
    sousTitre: 'Harry Potter · Marvel · Fast & Furious · dans l’ordre des films' },
  { id: 'fiche', route: '/title/film/299534', duree: 7.5, action: 'fiche', titre: 'La fiche d’un titre',
    sousTitre: 'Note · distribution · bandes-annonces · où le voir' },
  { id: 'galerie', route: '/galerie', duree: 9.5, action: 'galerie', titre: 'Ta galerie, classée toute seule',
    sousTitre: '659 visuels · reconnus par plateforme automatiquement' },
  { id: 'plateforme', route: '/plateforme/disneyplus', duree: 6.5, action: 'grille',
    titre: 'Chaque plateforme a sa page', sousTitre: 'Disney+ · Crunchyroll · Prime Video · Netflix · Max…' },
  { id: 'recherche', route: '/recherche?q=harry', duree: 8, action: 'recherche',
    titre: 'La recherche répond pendant que tu tapes', sousTitre: 'Titres, personnes, genres — en français' },
  { id: 'liste', route: '/ma-liste', duree: 6, action: 'liste', titre: 'Ta liste à toi',
    sousTitre: 'Tes préférés gardés, retrouvés quand tu veux' },
  { id: 'profils', route: '/profils', duree: 6.5, action: 'profils', titre: 'Un profil pour chacun',
    sousTitre: 'Et un espace enfant' },
  { id: 'reprendre', route: '/reprendre', duree: 6.5, action: 'reprendre', titre: 'Tu reprends où tu t’étais arrêté',
    sousTitre: 'Le film, la série, la minute exacte' },
  { id: 'admin', route: '/maj-galerie', duree: 8.5, action: 'admin', titre: 'Ajoute tes propres visuels',
    sousTitre: 'La page de mise à jour publie sur ton dépôt GitHub' },
  { carte: 'fin', duree: 6.4,
    voix: 'ORION. Cinéma, séries et TV en direct. C’est ouvert, maintenant.' },
];

/* ---------------------------------------------------------------- outillage */
function argvVal(drapeau) { const i = process.argv.indexOf(drapeau); return i > 0 ? process.argv[i + 1] : null; }
function urlDe(route) {
  const base = ADRESSE.replace(/\/+$/, '') + '/';
  return !route || route === '/' ? base : base + route.replace(/^\/+/, '');
}

const PROFIL = {
  profiles: [{ id: '0f6f2b4e-6c21-4a3d-9d2e-7c1b5a9f0e11', name: 'Alex', avatar: '', kid: false }],
  current: '0f6f2b4e-6c21-4a3d-9d2e-7c1b5a9f0e11',
};

/* ------------------------------------------------------------------ graphisme */
const STYLE_BANDEAU = `
.orion-teaser-barre {
  position: fixed; left: 24px; right: 24px; bottom: 22px; z-index: 2147483000;
  display: flex; align-items: center; gap: 16px; padding: 14px 18px; border-radius: 16px;
  background: rgba(8,10,14,.82); backdrop-filter: blur(14px) saturate(140%);
  border: 1px solid rgba(255,255,255,.14); box-shadow: 0 18px 50px rgba(0,0,0,.55);
  font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; color: #f4f6fb;
  opacity: 0; transform: translateY(14px);
  animation: orionBarre 700ms cubic-bezier(.2,.9,.2,1) 380ms forwards;
}
@keyframes orionBarre { to { opacity: 1; transform: none } }
.orion-teaser-barre .pastille { flex: 0 0 auto; font-size: 12px; font-weight: 800; letter-spacing: .14em;
  padding: 7px 10px; border-radius: 9px; color: #0b0d12;
  background: linear-gradient(135deg,#ffd166,#f25c54 65%,#8b5cf6); }
.orion-teaser-barre .titre { font-size: 21px; font-weight: 800; letter-spacing: -.01em; }
.orion-teaser-barre .ligne { flex: 1 1 auto; width: 1px; height: 30px; background: rgba(255,255,255,.16) }
.orion-teaser-barre .sous { font-size: 14.5px; color: #b9c2d4; font-weight: 500 }
.orion-teaser-marque { position: fixed; top: 18px; right: 20px; z-index: 2147483000;
  font-family: system-ui, sans-serif; font-size: 12.5px; letter-spacing: .06em;
  color: rgba(244,246,251,.72); background: rgba(8,10,14,.6);
  border: 1px solid rgba(255,255,255,.12); padding: 7px 12px; border-radius: 999px;
  backdrop-filter: blur(10px); }
`;

function htmlCarte({ surTitre, titre, sous, url }) {
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>
  * { box-sizing: border-box }
  body { margin: 0; width: ${LARGEUR}px; height: ${HAUTEUR}px; overflow: hidden; color: #f4f6fb;
    background: radial-gradient(1200px 700px at 20% -10%, #2b1d5e 0%, transparent 60%),
                radial-gradient(900px 600px at 110% 20%, #5b1f3f 0%, transparent 55%),
                radial-gradient(700px 500px at 50% 120%, #0f3b57 0%, transparent 60%), #05060a;
    font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
    display: flex; flex-direction: column; justify-content: center; padding: 0 90px }
  .grain { position: absolute; inset: 0; opacity: .35;
    background-image: radial-gradient(rgba(255,255,255,.06) 1px, transparent 1px); background-size: 4px 4px }
  .sur { font-size: 15px; letter-spacing: .38em; text-transform: uppercase; color: #ffd166; font-weight: 700 }
  h1 { font-size: 116px; line-height: .94; margin: 18px 0 8px; font-weight: 900; letter-spacing: -.035em;
    background: linear-gradient(120deg,#fff 12%,#c9b8ff 55%,#ffd166 92%);
    -webkit-background-clip: text; background-clip: text; color: transparent }
  h1 .fin { font-size: 74px; background: none; -webkit-background-clip: initial; color: #fff }
  .barre { width: 168px; height: 6px; border-radius: 999px; margin: 26px 0 22px;
    background: linear-gradient(90deg,#ffd166,#f25c54 55%,#8b5cf6) }
  .sous { font-size: 27px; color: #c2cadb; max-width: 940px; line-height: 1.42; font-weight: 500 }
  .url { margin-top: 44px; display: inline-flex; align-items: center; gap: 12px; font-size: 24px;
    font-weight: 700; padding: 15px 24px; border-radius: 14px; width: max-content;
    border: 1px solid rgba(255,255,255,.18); background: rgba(255,255,255,.07) }
  .puce { width: 11px; height: 11px; border-radius: 50%; background: #4ade80; box-shadow: 0 0 18px #4ade80 }
  .pied { position: absolute; bottom: 34px; left: 90px; right: 90px; display: flex;
    justify-content: space-between; font-size: 14px; color: #8b94a7; letter-spacing: .1em }
  </style></head><body><div class="grain"></div>
  <div class="sur">${surTitre}</div><h1>${titre}</h1><div class="barre"></div>
  <div class="sous">${sous}</div>
  ${url ? `<div class="url"><span class="puce"></span>${url}</div>` : ''}
  <div class="pied"><span>ORION</span><span>GRATUIT · SANS COMPTE · SANS PUB</span></div>
  </body></html>`;
}

const CARTES = {
  ouverture: { fichier: 'carte-ouverture.png', html: () => htmlCarte({
    surTitre: 'Ça y est, c’est ouvert', titre: 'ORION',
    sous: 'Films, séries, animés et sagas — une seule adresse, gratuite, sans compte et sans pub.',
    url: 'orion-stream-tv.github.io/site-de-streaming' }) },
  fin: { fichier: 'carte-fin.png', html: () => htmlCarte({
    surTitre: 'À tout de suite', titre: 'ORION<span class="fin">.</span>',
    sous: 'Cinéma, séries & TV en direct. Ton catalogue, ta galerie, tes profils.',
    url: 'orion-stream-tv.github.io/site-de-streaming' }) },
};

/* ------------------------------------------------------------------ gestes */
const ATTENTE = async (page) => {
  await page.waitForSelector('.hero-title, .media-card, .admin-wrap, .section-title, .profile-card',
    { timeout: 45000 }).catch(() => {});
  await page.waitForTimeout(2800);
};

const ACTIONS = {
  async rails(page) {
    for (const pas of [520, 1180, 1900, 2650, 3400]) {
      await page.mouse.move(640, 300 + Math.random() * 200);
      await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'smooth' }), pas);
      await page.waitForTimeout(1500);
    }
  },
  async grille(page) {
    await page.mouse.move(700, 520);
    for (const pas of [420, 900, 1450]) {
      await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'smooth' }), pas);
      await page.waitForTimeout(1400);
    }
    await page.locator('.media-card').nth(6).hover().catch(() => {});
    await page.waitForTimeout(1200);
  },
  async sagas(page) {
    await page.mouse.move(660, 430);
    await page.waitForTimeout(1400);
    for (const pas of [420, 980, 1520]) {
      await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'smooth' }), pas);
      await page.waitForTimeout(1500);
    }
  },
  async fiche(page) {
    // La fiche doit être chargée : si TMDB a traîné, on clique « Essayer encore ».
    for (let i = 0; i < 4; i += 1) {
      const casse = await page.locator('text=/Impossible de charger/i').count().catch(() => 0);
      if (!casse) break;
      const reessai = page.locator('button', { hasText: /essayer/i }).first();
      if (await reessai.count()) await reessai.click().catch(() => {});
      await page.waitForTimeout(6000);
    }
    await page.waitForTimeout(2500);
    await page.mouse.move(700, 480);
    for (const pas of [340, 760, 1180]) {
      await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'smooth' }), pas);
      await page.waitForTimeout(1500);
    }
  },
  async galerie(page) {
    for (const pas of [380, 900, 1500, 2100]) {
      await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'smooth' }), pas);
      await page.waitForTimeout(1500);
    }
  },
  async recherche(page) {
    const champ = page.locator('input[type="search"], input[name="q"], input[placeholder*="echercher"]').first();
    if (await champ.count()) {
      await champ.click({ delay: 40 }).catch(() => {});
      await champ.fill('').catch(() => {});
      await champ.type('harry potter', { delay: 190 }).catch(() => {});
      await page.waitForTimeout(2400);
    }
    await page.evaluate(() => window.scrollTo({ top: 420, behavior: 'smooth' }));
    await page.waitForTimeout(1500);
  },
  async liste(page) {
    await page.mouse.move(560, 420);
    await page.locator('.media-card').first().hover().catch(() => {});
    await page.waitForTimeout(1600);
    await page.evaluate(() => window.scrollTo({ top: 460, behavior: 'smooth' }));
    await page.waitForTimeout(1800);
  },
  async profils(page) {
    await page.mouse.move(520, 430);
    await page.locator('.profile-card, [class*="profile"]').first().hover().catch(() => {});
    await page.waitForTimeout(1700);
    await page.mouse.move(900, 520, { steps: 20 });
    await page.waitForTimeout(1600);
  },
  async reprendre(page) {
    await page.evaluate(() => window.scrollTo({ top: 0 }));
    await page.mouse.move(420, 300);
    await page.locator('.resume-link, .media-card').first().hover().catch(() => {});
    await page.waitForTimeout(1700);
    await page.mouse.move(760, 380, { steps: 14 });
    await page.waitForTimeout(1500);
    await page.evaluate(() => window.scrollTo({ top: 220, behavior: 'smooth' }));
    await page.waitForTimeout(1700);
  },
  async admin(page) {
    await page.evaluate(() => window.scrollTo({ top: 260, behavior: 'smooth' }));
    await page.waitForTimeout(1500);
    await page.locator('input').first().scrollIntoViewIfNeeded().catch(() => {});
    await page.waitForTimeout(1400);
    await page.evaluate(() => window.scrollTo({ top: 620, behavior: 'smooth' }));
    await page.waitForTimeout(1600);
  },
};

/* --------------------------------------------- vraie vie : liste et reprise */
/* On récolte de VRAIS titres affichés par le site, puis on meuble la bibliothèque
   du profil filmé : « Ma liste » et « Reprendre » montrent du contenu réel. */
async function recolteTitres(browser) {
  const ctx = await browser.newContext({ viewport: { width: LARGEUR, height: HAUTEUR } });
  await ctx.addInitScript(([p]) => {
    try {
      window.localStorage.setItem('orion.profiles.v1', JSON.stringify(p));
      window.sessionStorage.setItem('orion.splash.seen', '1');
      window.sessionStorage.setItem('orion.gate.seen', '1');
    } catch { /* stockage indisponible */ }
  }, [PROFIL]);
  const page = await ctx.newPage();
  const butine = async (route, tentatives = 3) => {
    for (let i = 0; i < tentatives; i += 1) {
      await page.goto(urlDe(route), { waitUntil: 'domcontentloaded' }).catch(() => {});
      await page.waitForSelector('.media-card a', { timeout: 40000 }).catch(() => {});
      const trouve = await page.$$eval('.media-card a', (as) => as.slice(0, 14).map((a) => {
        const m = (a.getAttribute('href') || '').match(/\/title\/(film|tv|serie)\/(\d+)/);
        const img = a.querySelector('img');
        const src = img ? (img.currentSrc || img.getAttribute('src') || '') : '';
        const pm = src.match(/\/t\/p\/[^/]+(\/[^?"]+\.jpe?g)/);
        const titre = (a.getAttribute('aria-label') || a.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 60);
        return m && titre ? { type: m[1] === 'serie' ? 'tv' : m[1], id: m[2], titre, poster: pm ? pm[1] : '' } : null;
      })).catch(() => []);
      const bons = trouve.filter(Boolean);
      if (bons.length) return bons;
      await page.waitForTimeout(2500);
    }
    return [];
  };
  const films = await butine('/films');
  const series = await butine('/series');
  await ctx.close();
  return { films, series };
}

function biblio(films, series) {
  const melange = [...films.slice(0, 4), ...series.slice(0, 2)];
  const favoris = melange.map((x, i) => ({
    id: Number(x.id) || x.id, type: x.type, title: x.titre, poster_path: x.poster,
    vote_average: 7.4 + i * 0.2,
    release_date: `202${2 + (i % 3)}-0${1 + (i % 9)}-1${i % 9}`,
  }));
  const progress = [];
  const pousse = (x, saison, episode, duree, vus) => progress.push({
    type: x.type, id: x.id, season: saison, episode, title: x.titre, poster_path: x.poster,
    duration: duree, seconds: vus, minutesVue: Math.round((vus / 60) * 10) / 10,
    updatedAt: Date.now() - progress.length * 36e5,
  });
  if (series[0]) pousse(series[0], 2, 4, 2880, 1290);
  if (films[0]) pousse({ ...films[0], type: 'film' }, 0, 0, 7380, 3420);
  if (series[1]) pousse(series[1], 1, 7, 2460, 940);
  return { favoris, progress };
}

/* ---------------------------------------------------------------- tournage */
async function tourneCarte(browser, cle) {
  const ctx = await browser.newContext({ viewport: { width: LARGEUR, height: HAUTEUR } });
  const page = await ctx.newPage();
  await page.setContent(CARTES[cle].html(), { waitUntil: 'load' });
  await page.waitForTimeout(700);
  await page.screenshot({ path: join(DOSSIER_CARTES, CARTES[cle].fichier) });
  await ctx.close();
  console.log(`  ✓ carte : ${CARTES[cle].fichier}`);
}

async function tournePlan(browser, plan, indice, biblioJson) {
  const debut = Date.now();
  const ctx = await browser.newContext({
    viewport: { width: LARGEUR, height: HAUTEUR },
    recordVideo: { dir: VIDS, size: { width: LARGEUR, height: HAUTEUR } },
    deviceScaleFactor: 1, timezoneId: 'Europe/Paris', locale: 'fr-FR',
  });
  await ctx.addInitScript(([p, biblioCle, biblioVal]) => {
    try {
      window.localStorage.setItem('orion.profiles.v1', JSON.stringify(p));
      window.localStorage.setItem(biblioCle, biblioVal);
      window.sessionStorage.setItem('orion.splash.seen', '1');
      window.sessionStorage.setItem('orion.gate.seen', '1');
    } catch { /* stockage indisponible */ }
  }, [PROFIL, 'orion.library.v1', biblioJson]);

  const page = await ctx.newPage();
  const reponse = await page.goto(urlDe(plan.route), { waitUntil: 'domcontentloaded' }).catch(() => null);
  await ATTENTE(page);

  if (plan.titre) {
    await page.addStyleTag({ content: STYLE_BANDEAU });
    await page.evaluate(({ titre, sous, marque }) => {
      const barre = document.createElement('div');
      barre.className = 'orion-teaser-barre';
      barre.innerHTML = '<span class="pastille">ORION</span><span class="titre"></span>'
        + '<span class="ligne"></span><span class="sous"></span>';
      barre.querySelector('.titre').textContent = titre;
      barre.querySelector('.sous').textContent = sous;
      const m = document.createElement('div');
      m.className = 'orion-teaser-marque';
      m.textContent = marque;
      document.body.append(barre, m);
    }, { titre: plan.titre, sous: plan.sousTitre || '', marque: 'orion-stream-tv.github.io' });
  }

  if (plan.action && ACTIONS[plan.action]) await ACTIONS[plan.action](page).catch(() => {});

  const ecoulee = Date.now() - debut;
  const minimum = (plan.duree + 4) * 1000;
  if (ecoulee < minimum) await page.waitForTimeout(minimum - ecoulee);

  const video = page.video();
  const nbCartes = await page.locator('.media-card').count().catch(() => -1);
  await page.close();
  const chemin = video ? await video.path().catch(() => null) : null;
  await ctx.close();

  if (!chemin) { console.log(`  ✗ plan ${plan.id} : pas de bande`); return null; }
  const destination = join(VIDS, `plan-${String(indice + 1).padStart(2, '0')}-${plan.id}.webm`);
  try { renameSync(chemin, destination); } catch { /* déjà nommé */ }
  console.log(`  ✓ plan ${plan.id} · ${statSync(destination).size >> 10} Ko · ${nbCartes} carte(s) · HTTP ${reponse ? reponse.status() : '?'}`);
  return destination;
}

export async function tourner({ seulement = null } = {}) {
  const browser = await chromium.launch({ args: ['--no-sandbox', '--force-color-profile=srgb'] });

  const rec = await recolteTitres(browser);
  const bib = biblio(rec.films, rec.series);
  console.log(`récolte : ${rec.films.length} films, ${rec.series.length} séries · `
    + `liste ${bib.favoris.length} titres · reprise ${bib.progress.length} en-cours`);
  const fiche = PLAN.find((x) => x.id === 'fiche');
  const vedette = rec.films[0] || rec.series[0];
  if (fiche && vedette) {
    fiche.route = vedette.type === 'tv' ? `/title/tv/${vedette.id}` : `/title/film/${vedette.id}`;
    console.log(`fiche filmée : ${vedette.titre} (${fiche.route})`);
  }
  const biblioJson = JSON.stringify({ v: 2, byProfile: { [PROFIL.current]: {
    favorites: bib.favoris, favChannels: [], progress: bib.progress, lang: 'vf' } } });

  if (!argvVal('--sans-cartes')) for (const cle of Object.keys(CARTES)) await tourneCarte(browser, cle);

  let tours = 0;
  for (let i = 0; i < PLAN.length; i += 1) {
    const plan = PLAN[i];
    if (plan.carte) continue;
    if (seulement && !seulement.includes(plan.id)) continue;
    console.log(`→ tournage : ${plan.id} (${plan.route})`);
    if (await tournePlan(browser, plan, i, biblioJson)) tours += 1;
  }

  for (const parasite of readdirSync(VIDS)) if (parasite.startsWith('page@')) rmSync(join(VIDS, parasite), { force: true });
  await browser.close();

  let t = 0;
  const minutage = PLAN.map((p) => { const depart = t; t += p.duree; return { ...p, depart }; });
  writeFileSync(join(DOSSIER, 'plan.json'),
    JSON.stringify({ adresse: ADRESSE, total: t, plans: minutage }, null, 2));
  console.log(`\n${tours} plan(s) tourné(s) · durée montée : ${t.toFixed(1)} s · plan.json écrit`);
  return minutage;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const s = argvVal('--plans');
  tourner({ seulement: s ? s.split(',') : null });
}
