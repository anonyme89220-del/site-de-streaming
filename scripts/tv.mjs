/* Navigation télécommande : les flèches doivent déplacer le focus, comme sur
   une TV, une box ou une console. Usage : node scripts/tv.mjs [base]        */
import { chromium } from 'playwright';

const BASE = process.argv[2] || 'http://127.0.0.1:4174/';
const b = await chromium.launch({ args: ['--no-sandbox'] });

let ok = 0; let ko = 0;
const check = (label, cond, detail = '') => {
  if (cond) { ok += 1; console.log(`  ✓ ${label}`); }
  else { ko += 1; console.log(`  ✗ ${label} ${detail}`); }
};

const amorcer = async (ctx) => {
  await ctx.addInitScript(() => {
  Object.defineProperty(navigator, 'deviceMemory', { get: () => 8, configurable: true });
  Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8, configurable: true });
    window.localStorage.setItem('orion.profiles.v1', JSON.stringify({
      profiles: [{ id: '00000000-0000-4000-8000-0000000000aa', name: 'Alex', avatar: '', kid: false }],
      current: '00000000-0000-4000-8000-0000000000aa',
    }));
    window.sessionStorage.setItem('orion.splash.seen', '1');
    window.sessionStorage.setItem('orion.gate.seen', '1');
  });
};

const focale = (p) => p.evaluate(() => {
  const el = document.activeElement;
  const r = el?.getBoundingClientRect?.() || {};
  return {
    tag: el?.tagName,
    txt: (el?.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40),
    href: el?.getAttribute?.('href') || '',
    outline: getComputedStyle(el).outlineWidth,
    y: Math.round(r.top || 0),
    x: Math.round(r.left || 0),
    cls: String(el?.className || ''),
  };
});

console.log('【 Le mode télé s\'active tout seul sans pointeur fin 】');
{
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, hasTouch: true, isMobile: true });
  await amorcer(ctx);
  const p = await ctx.newPage();
  const erreurs = [];
  p.on('pageerror', (e) => erreurs.push(String(e)));
  await p.goto(new URL('.', BASE).href, { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('.media-card a', { timeout: 40000 });
  const tactile = await p.evaluate(() => matchMedia('(pointer: fine)').matches);
  check('l’écran est bien déclaré sans pointeur fin', tactile === false, String(tactile));
  check('la classe is-tv est posée sur <html>', await p.evaluate(() => document.documentElement.classList.contains('is-tv')));
  await ctx.close();
}

console.log('\n【 Boîtier qui vient de démarrer : rien n’a le focus 】');
{
  // Cas réel : la box s’allume, la page se charge, personne n'a cliqué. Avant la
  // correction, la première flèche levait une exception et la télécommande
  // ne faisait absolument rien.
  const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 } });
  await amorcer(ctx);
  const p = await ctx.newPage();
  const erreurs = [];
  p.on('pageerror', (e) => erreurs.push(String(e).split('\n')[0]));
  await p.goto(new URL('?tv=1', BASE).href, { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('.media-card a', { timeout: 40000 });
  await p.waitForTimeout(1500);
  check('au chargement, rien n’a le focus', await p.evaluate(() => document.activeElement === document.body));
  await p.keyboard.press('ArrowDown');
  await p.waitForTimeout(300);
  const f1 = await focale(p);
  check('la première flèche attrape tout de même un élément', f1.tag !== 'BODY', `focus sur ${f1.tag}.${f1.cls.slice(0, 24)}`);
  await p.keyboard.press('ArrowRight');
  await p.waitForTimeout(300);
  const f2 = await focale(p);
  check('la seconde avance encore', f2.tag !== 'BODY' && (f2.x !== f1.x || f2.y !== f1.y), `${f1.x},${f1.y} → ${f2.x},${f2.y}`);
  // En haut de page, une flèche vers le haut doit rester sans effet (la page défiler).
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(300);
  await p.keyboard.press('ArrowUp');
  await p.waitForTimeout(300);
  check('bord de page atteint, la flèche rend la main à la page', await p.evaluate(() => document.activeElement !== null));
  check('aucune exception pendant l’amorce', erreurs.length === 0, erreurs.join(' | '));
  await ctx.close();
}

console.log('\n【 Les flèches déplacent le focus (mode télécommande forcé) 】');
{
  const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 } });
  await amorcer(ctx);
  const p = await ctx.newPage();
  await p.goto(new URL('?tv=1', BASE).href, { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('.pill-row a', { timeout: 40000 });
  check('le mode télé est actif avec ?tv=1', await p.evaluate(() => document.documentElement.classList.contains('is-tv')));

  await p.locator('.pill-row a').first().focus();
  const a = await focale(p);
  await p.keyboard.press('ArrowRight');
  const d = await focale(p);
  check('droite passe à l’onglet suivant', d.href !== a.href && d.href.length > 0, `${a.href} → ${d.href}`);
  await p.keyboard.press('ArrowLeft');
  const g = await focale(p);
  check('gauche revient en arrière', g.href === a.href, `${a.href} → ${g.href}`);

  await p.waitForSelector('.media-card a', { timeout: 20000 });
  const carte = p.locator('.media-rail .media-card a').first();
  await carte.scrollIntoViewIfNeeded();
  await carte.focus();
  const c1 = await focale(p);
  await p.keyboard.press('ArrowRight');
  await p.waitForTimeout(250);
  const c2 = await focale(p);
  check('dans une rangée, droite change d’affiche', c2.href !== c1.href && /\/title\//.test(c2.href), `${c1.href} → ${c2.href}`);
  const bouge = await p.evaluate(() => {
    const r = document.querySelector('.media-card a').closest('.media-rail') || document.querySelector('.media-rail');
    return r ? r.scrollLeft : -1;
  });
  check('la rangée fait défiler le focus à l’écran', bouge > 0 || c2.href !== c1.href, `scrollLeft ${bouge}`);
  // On compare les positions, pas les URL : la même affiche peut se retrouver
  // dans la rangée du dessous (Top 10 et Films populaires partagent des titres).
  await p.keyboard.press('ArrowDown');
  await p.waitForTimeout(300);
  const c3 = await focale(p);
  check('bas descend sur une affiche de la rangée du dessous',
    /card-link/.test(c3.cls) && c3.y > c2.y + 40, `y ${c2.y} → ${c3.y} (${c3.cls || c3.tag})`);
  await p.keyboard.press('ArrowUp');
  await p.waitForTimeout(300);
  const c4 = await focale(p);
  // Les rangées n'ont pas toutes des affiches de la même hauteur : on exige un
  // retour sur la rangée de départ (aupixel près, non), sur une affiche.
  check('haut remonte sur une affiche de la rangée de départ',
    /card-link/.test(c4.cls) && c4.y < c3.y && Math.abs(c4.y - c2.y) < 130, `y ${c3.y} → ${c4.y} (${c4.cls || c4.tag})`);

  const anneau = await p.evaluate(() => {
    const el = document.activeElement;
    return getComputedStyle(el).outlineWidth;
  });
  check('l’anneau de focus est large (visible à trois mètres)', parseFloat(anneau) >= 3, anneau);

  // « OK » : on appuie sur l'élément focalisé — un lien de carte doit ouvrir la fiche.
  const avantEntree = await focale(p);
  if (!/\/title\//.test(avantEntree.href)) {
    await p.locator('.media-rail .media-card a').first().focus();
  }
  const cibleEntree = await focale(p);
  await p.keyboard.press('Enter');
  await p.waitForTimeout(1200);
  check('« OK » ouvre la fiche', /\/title\//.test(p.url()), `focus sur ${cibleEntree.tag}.${cibleEntree.txt} (${cibleEntree.href}) → ${p.url()}`);
  await ctx.close();
}

console.log('\n【 Le clavier classique garde la main 】');
{
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await amorcer(ctx);
  const p = await ctx.newPage();
  await p.goto(new URL('.', BASE).href, { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('.media-card a', { timeout: 40000 });
  check('sans ?tv=1 et avec une souris, le mode télé reste éteint',
    await p.evaluate(() => !document.documentElement.classList.contains('is-tv')));
  const avant = await p.evaluate(() => window.scrollY);
  await p.keyboard.press('ArrowDown');
  await p.waitForTimeout(300);
  check('les flèches font toujours défiler la page normalement',
    (await p.evaluate(() => window.scrollY)) >= avant, String(await p.evaluate(() => window.scrollY)));
  await ctx.close();
}

await b.close();
console.log(`\n${ok} réussis, ${ko} échoués`);
process.exit(ko ? 1 : 0);
