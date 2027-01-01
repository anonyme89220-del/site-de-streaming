/* Le parcours « Reprendre », dans un vrai navigateur : ouvrir une lecture,
   laisser passer le temps, vérifier que la reprise ramène au bon endroit.
   Usage : node scripts/reprendre.mjs [base]            */
import { chromium } from 'playwright';

const BASE = process.argv[2] || 'http://127.0.0.1:4174/';
const FILM = '157336';   // Interstellar : présent au catalogue, durées connues

const b = await chromium.launch({ args: ['--no-sandbox'] });
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.addInitScript(() => {
  window.localStorage.setItem('orion.profiles.v1', JSON.stringify({
    profiles: [{ id: '00000000-0000-4000-8000-0000000000aa', name: 'Alex', avatar: '', kid: false }],
    current: '00000000-0000-4000-8000-0000000000aa',
  }));
  window.sessionStorage.setItem('orion.splash.seen', '1');
  window.sessionStorage.setItem('orion.gate.seen', '1');
});
const p = await ctx.newPage();
const erreurs = [];
p.on('pageerror', (e) => erreurs.push(String(e)));

let ok = 0; let ko = 0;
const check = (label, cond, detail = '') => {
  if (cond) { ok += 1; console.log(`  ✓ ${label}`); }
  else { ko += 1; console.log(`  ✗ ${label} ${detail}`); }
};

const lireFile = () => p.evaluate(() => {
  const d = JSON.parse(localStorage.getItem('orion.library.v1') || '{}');
  const slice = (d.byProfile || {})['00000000-0000-4000-8000-0000000000aa'] || {};
  return slice.progress || [];
});

console.log('【 Ouvrir une lecture mémorise la place 】');
await p.clock.install();
await p.goto(new URL(`watch/movie/${FILM}`, BASE).href, { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => {
  const h = document.querySelector('.watch-title h1');
  return h && !/Chargement/.test(h.textContent);
}, null, { timeout: 40000 });
let file = await lireFile();
check('l’entrée apparaît dès l’ouverture', file.length === 1, JSON.stringify(file.map((x) => x.title)));
check('la durée du film est mémorisée', (file[0]?.duration || 0) > 60, `duration=${file[0]?.duration}`);

console.log('\n【 Le temps passé est compté 】');
// runFor (et non fastForward) déclenche bien le setInterval aussi souvent
// que nécessaire sur la durée simulée.
await p.clock.runFor(125000);
await p.waitForTimeout(400);
file = await lireFile();
const vus = file[0]?.seconds || 0;
check('deux minutes devant le lecteur = deux minutes vues', vus >= 120 && vus <= 180, `${vus} s`);
check('la position est annoncée sur la page de lecture',
  /min vues/.test((await p.locator('.watch-position').textContent().catch(() => '')) || ''),
  (await p.locator('.watch-position').textContent().catch(() => '')).trim());

console.log('\n【 La page « Reprendre » 】');
await p.goto(new URL('reprendre', BASE).href, { waitUntil: 'domcontentloaded' });
await p.waitForSelector('.resume-card', { timeout: 20000 });
check('la carte de reprise est là', await p.locator('.resume-card').count() === 1);
const href = await p.locator('.resume-link').first().getAttribute('href');
// Le site peut être servi sous un sous-chemin (GitHub Pages) : on compare la fin.
check('elle renvoie sur la lecture, pas sur la fiche',
  (href || '').endsWith(`/watch/movie/${FILM}`), href);
const largeur = await p.locator('.resume-bar i').first().evaluate((e) => e.style.width).catch(() => '');
check('la barre d’avancement reflète le temps vu', /%$/.test(largeur) && Number(largeur.replace('%', '')) > 0 && Number(largeur.replace('%', '')) < 100, largeur);
const texteCarte = (await p.locator('.resume-card').first().innerText()).replace(/\s+/g, ' ');
check('la carte dit ce qu’il reste à voir', /restantes|terminé/.test(texteCarte), texteCarte);
check('le compteur de la page est juste',
  /1 lecture en mémoire/.test((await p.locator('.page-count').textContent()) || ''), (await p.locator('.page-count').textContent()));

console.log('\n【 Accès depuis l’accueil et la navigation 】');
await p.goto(new URL('.', BASE).href, { waitUntil: 'domcontentloaded' });
await p.waitForSelector('.yl-resume', { timeout: 30000 });
check('l’accueil affiche la rangée « Reprendre »', await p.locator('.yl-resume-rail .resume-card').count() > 0);
check('l’onglet « Reprendre » est dans la barre du haut',
  await p.locator('.pill-row a[href$="/reprendre"]').count() === 1);
check('le raccourci du bas mène aussi à Reprendre',
  await p.locator('.dock a[href$="/reprendre"]').count() === 1);
const pastille = await p.locator('.dock a[href$="/reprendre"] .dock-badge').textContent().catch(() => '');
check('le raccourci du bas annonce le nombre de lectures', pastille.trim() === '1', pastille);

await p.locator('.pill-row a[href$="/reprendre"]').click();
await p.waitForSelector('.resume-card', { timeout: 20000 });
check('l’onglet ouvre bien la page', /reprendre/.test(p.url()), p.url());

console.log('\n【 Retirer une entrée 】');
await p.locator('.resume-x').first().click();
await p.waitForTimeout(500);
check('la carte disparaît', await p.locator('.resume-card').count() === 0);
file = await lireFile();
check('la file est vide dans le stockage', file.length === 0, JSON.stringify(file));
check('l’état vide explique comment remplir la file',
  /file de reprise est vide/.test((await p.locator('.empty-state').innerText().catch(() => ''))), '');

check('aucune erreur JavaScript', erreurs.length === 0, erreurs.slice(0, 2).join(' | '));
await b.close();
console.log(`\n${ok} réussis, ${ko} échoués`);
process.exit(ko ? 1 : 0);
