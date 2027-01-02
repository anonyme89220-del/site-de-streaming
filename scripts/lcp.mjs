import { chromium } from 'playwright';
const BASE = process.argv[2] || 'http://127.0.0.1:4174/';
const b = await chromium.launch({ args: ['--no-sandbox'] });

const sonder = async (etiquette, effectiveType, saveData) => {
  const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 } });
  await ctx.addInitScript(({ eff, sd }) => {
    localStorage.setItem('orion.profiles.v1', JSON.stringify({
      profiles: [{ id: '00000000-0000-4000-8000-0000000000aa', name: 'Alex', avatar: '', kid: false }],
      current: '00000000-0000-4000-8000-0000000000aa',
    }));
    sessionStorage.setItem('orion.splash.seen', '1');
    sessionStorage.setItem('orion.gate.seen', '1');
    Object.defineProperty(navigator, 'deviceMemory', { get: () => 8, configurable: true });
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8, configurable: true });
    Object.defineProperty(navigator, 'connection', {
      value: { effectiveType: eff, saveData: sd, downlink: 1.6, rtt: 150 }, configurable: true,
    });
    window.__lcp = 0;
    try {
      new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = Math.round(e.startTime); })
        .observe({ type: 'largest-contentful-paint', buffered: true });
    } catch { /* pas de LCP ici */ }
  }, { eff: effectiveType, sd: saveData });

  const p = await ctx.newPage();
  await p.bringToFront();
  const cdp = await ctx.newCDPSession(p);
  const dl = { 'slow-2g': 200, '2g': 300, '3g': 700, '4g': 1600 }[effectiveType] * 1024 / 8;
  const lat = { 'slow-2g': 2000, '2g': 1400, '3g': 300, '4g': 150 }[effectiveType];
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false, latency: lat, downloadThroughput: dl, uploadThroughput: dl / 4,
  });
  await p.goto(BASE, { waitUntil: 'load' });
  await p.waitForSelector('.hero-bg', { timeout: 60000 });
  await p.waitForTimeout(11000);
  const m = await p.evaluate(() => {
    // Le fond est choisi par la liaison : on lit la taille réellement demandée.
    const bg = document.querySelector('.hero-bg');
    const srcset = bg ? (bg.getAttribute('srcset') || '').match(/w\d+/g) || [] : [];
    return {
      fcp: Math.round((performance.getEntriesByName('first-contentful-paint')[0] || {}).startTime || 0),
      lcp: window.__lcp,
      srcset: srcset.join('+') || '—',
      src: bg ? (bg.getAttribute('src').match(/\/p\/(w\d+)\//) || [])[1] || '?' : '—',
      ampules: document.querySelectorAll('.yl-lights-row').length,
    };
  });
  console.log(`  ${etiquette.padEnd(24)} FCP ${String(m.fcp).padStart(5)} ms · LCP ${String(m.lcp).padStart(5)} ms`
    + ` · fond ${m.src} (offres ${m.srcset}) · ${m.ampules} rangée(s) d'ampules`);
  await ctx.close();
};

for (const [e, eff, sd] of [
  ['4G (télé de salon)', '4g', false],
  ['3G', '3g', false],
  ['2G', '2g', false],
  ['4G + économie de données', '4g', true],
]) await sonder(e, eff, sd);
await b.close();
