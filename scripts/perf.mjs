/* Mesure ce que le site coûte vraiment à charger, sur une liaison lente de
   télécommande/téléphone. Usage : node scripts/perf.mjs [base]            */
import { chromium } from 'playwright';

const BASE = process.argv[2] || 'https://anonyme89220-del.github.io/site-de-streaming/';
const b = await chromium.launch();

const mesurer = async (label, { slow, route = '' }) => {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(() => {
    localStorage.setItem('orion.profiles.v1', JSON.stringify({
      profiles: [{ id: '00000000-0000-4000-8000-0000000000aa', name: 'Alex', avatar: '', kid: false }],
      current: '00000000-0000-4000-8000-0000000000aa',
    }));
    sessionStorage.setItem('orion.splash.seen', '1');
    sessionStorage.setItem('orion.gate.seen', '1');
  });
  const p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p);
  if (slow) {
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false, latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8,
    });
  }
  const reqs = []; const octets = new Map();
  p.on('response', async (r) => {
    let n = 0; try { n = (await r.body()).length; } catch { n = Number(r.headers()['content-length'] || 0); }
    const brut = (r.headers()['content-type'] || '').split(';')[0];
    const t = brut.startsWith('image/') ? 'image'
      : brut.startsWith('script') || /javascript/.test(brut) ? 'js'
      : brut.startsWith('text/css') ? 'css'
      : brut.startsWith('font') ? 'font'
      : brut.startsWith('application/json') ? 'json' : brut || 'autre';
    octets.set(t, (octets.get(t) || 0) + n);
    reqs.push({ url: r.url(), type: t, n });
  });
  await p.goto(new URL(route, BASE).href, { waitUntil: 'load' });
  await p.waitForTimeout(2500);
  const t = await p.evaluate(() => new Promise((res) => {
    const nav = performance.getEntriesByType('navigation')[0] || {};
    const paint = (nom) => (performance.getEntriesByName(nom)[0] || {}).startTime || 0;
    let lcp = 0;
    new PerformanceObserver((l) => { for (const e of l.getEntries()) lcp = e.startTime; })
      .observe({ type: 'largest-contentful-paint', buffered: true });
    setTimeout(() => res({
      dcl: Math.round(nav.domContentLoadedEventEnd || 0),
      load: Math.round(nav.loadEventEnd || 0),
      fcp: Math.round(paint('first-contentful-paint')),
      lcp: Math.round(lcp),
    }), 1200);
  }));
  const tot = [...octets.values()].reduce((a, x) => a + x, 0);
  console.log(`${label}`);
  const ko = (k) => ((octets.get(k) || 0) / 1024).toFixed(0);
  const hotes = {};
  for (const r of reqs) { try { const h = new URL(r.url).hostname; hotes[h] = (hotes[h] || 0) + 1; } catch {} }
  console.log(`  requests ${reqs.length} · ${(tot / 1024).toFixed(0)} Ko · js ${ko('js')} Ko · images ${ko('image')} Ko · css ${ko('css')} Ko · json ${ko('json')} Ko · fonts ${ko('font')} Ko`);
  console.log(`  hôtes : ${Object.entries(hotes).sort((a, b2) => b2[1] - a[1]).slice(0, 4).map(([h, n]) => `${h} ${n}`).join(' · ')}`);
  console.log(`  FCP ${t.fcp} ms · DCL ${t.dcl} ms · LCP ${t.lcp} ms · load ${t.load} ms`);
  await ctx.close();
};

await mesurer('Accueil, liaison rapide', { slow: false });
await mesurer('Accueil, liaison lente (4G télé)', { slow: true });
await mesurer('Lecture, liaison lente', { slow: true, route: 'watch/movie/157336' });
await b.close();
