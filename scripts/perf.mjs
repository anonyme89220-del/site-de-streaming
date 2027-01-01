/* Ce que le site coûte vraiment à charger, et ce que le cache rapporte.
   Usage : node scripts/perf.mjs [base]                                       */
import { chromium } from 'playwright';

const BASE = process.argv[2] || 'https://anonyme89220-del.github.io/site-de-streaming/';
const REPOS = 7000;      // même temps de repos partout, sinon on compare des choses différentes
const b = await chromium.launch();

const suivre = (p, seau) => {
  p.on('response', async (r) => {
    let n = 0;
    try { n = (await r.body()).length; } catch { n = Number(r.headers()['content-length'] || 0); }
    const brut = (r.headers()['content-type'] || '').split(';')[0];
    const t = brut.startsWith('image/') ? 'image'
      : brut.startsWith('script') || /javascript/.test(brut) ? 'js'
        : brut.startsWith('text/css') ? 'css'
          : brut.startsWith('font') ? 'font'
            : brut.startsWith('application/json') ? 'json' : 'autre';
    seau.octets.set(t, (seau.octets.get(t) || 0) + n);
    seau.n += 1;
    if (t === 'json') seau.hotes.set(r.url().split('/')[2], (seau.hotes.get(r.url().split('/')[2]) || 0) + 1);
  });
};

const moment = (p) => p.evaluate(() => new Promise((res) => {
  const nav = performance.getEntriesByType('navigation')[0] || {};
  const fcp = (performance.getEntriesByName('first-contentful-paint')[0] || {}).startTime || 0;
  let lcp = 0;
  try {
    new PerformanceObserver((l) => { for (const e of l.getEntries()) lcp = e.startTime; })
      .observe({ type: 'largest-contentful-paint', buffered: true });
  } catch { /* navigateur sans LCP */ }
  setTimeout(() => res({ fcp: Math.round(fcp), dcl: Math.round(nav.domContentLoadedEventEnd || 0), lcp: Math.round(lcp) }), 900);
}));

const ligne = (label, seau, t) => {
  const ko = (k) => ((seau.octets.get(k) || 0) / 1024).toFixed(0);
  const tot = [...seau.octets.values()].reduce((a, x) => a + x, 0);
  console.log(`  ${label}`);
  console.log(`    ${seau.n} requêtes · ${(tot / 1024).toFixed(0)} Ko — js ${ko('js')} · images ${ko('image')} · css ${ko('css')} · json ${ko('json')} · fonts ${ko('font')}`);
  console.log(`    FCP ${t.fcp} ms · DCL ${t.dcl} ms · LCP ${t.lcp} ms`);
};

const contexte = async (lent) => {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(() => {
    localStorage.setItem('orion.profiles.v1', JSON.stringify({
      profiles: [{ id: '00000000-0000-4000-8000-0000000000aa', name: 'Alex', avatar: '', kid: false }],
      current: '00000000-0000-4000-8000-0000000000aa',
    }));
    sessionStorage.setItem('orion.splash.seen', '1');
    sessionStorage.setItem('orion.gate.seen', '1');
    Object.defineProperty(navigator, 'deviceMemory', { get: () => 8, configurable: true });
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8, configurable: true });
  });
  const p = await ctx.newPage();
  if (lent) {
    const cdp = await ctx.newCDPSession(p);
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false, latency: 150,
      downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8,
    });
  }
  return { ctx, p };
};

console.log('【 Chargement initial 】');
for (const [label, lent, chemin] of [
  ['Accueil, liaison rapide', false, ''],
  ['Accueil, 4G de télévision', true, ''],
  ['Lecture, 4G de télévision', true, 'watch/movie/157336'],
]) {
  const { ctx, p } = await contexte(lent);
  const seau = { octets: new Map(), n: 0, hotes: new Map() };
  suivre(p, seau);
  await p.goto(new URL(chemin, BASE).href, { waitUntil: 'load' });
  await p.waitForTimeout(REPOS);
  ligne(label, seau, await moment(p));
  await ctx.close();
}

console.log('\n【 Aller-retour dans la même session (cache mémoire des métadonnées) 】');
{
  const { ctx, p } = await contexte(true);
  await p.goto(new URL('', BASE).href, { waitUntil: 'load' });
  await p.waitForSelector('.media-card a', { timeout: 60000 });
  await p.waitForTimeout(REPOS);

  const seau = { octets: new Map(), n: 0, hotes: new Map() };
  suivre(p, seau);
  // On entre dans une fiche puis on revient en arrière, sans rechargement :
  // c'est le trajet le plus fréquent sur une télécommande ou un téléphone.
  await p.locator('.media-rail .media-card a').first().click();
  await p.waitForTimeout(2500);
  await p.goBack({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(REPOS);
  const jsonRe = seau.octets.get('json') || 0;
  console.log(`  retour à l’accueil : ${seau.n} requêtes · ${(jsonRe / 1024).toFixed(0)} Ko de json`);
  console.log(`  APIs appelées : ${[...seau.hotes.entries()].map(([h, n]) => `${h} ${n}`).join(' · ') || 'aucune'}`);
  await ctx.close();

  // Contre-épreuve : rechargement complet, le cache mémoire repart de zéro.
  const c2 = await contexte(true);
  await c2.p.goto(new URL('', BASE).href, { waitUntil: 'load' });
  await c2.p.waitForTimeout(REPOS);
  const s2 = { octets: new Map(), n: 0, hotes: new Map() };
  suivre(c2.p, s2);
  await c2.p.reload({ waitUntil: 'domcontentloaded' });
  await c2.p.waitForTimeout(REPOS);
  console.log(`  rechargement complet : ${s2.n} requêtes · ${((s2.octets.get('json') || 0) / 1024).toFixed(0)} Ko de json`);
  await c2.ctx.close();
}

await b.close();
