import { chromium } from 'playwright';
const BASE = process.argv[2] || 'http://127.0.0.1:4173/';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
await ctx.addInitScript(() => {
  localStorage.setItem('orion.profiles.v1', JSON.stringify({ profiles: [{ id: '00000000-0000-4000-8000-0000000000aa', name: 'Alex', avatar: '43d08900-594c-11ed-b8c4-0ed5d266c077', kid: false }], current: '00000000-0000-4000-8000-0000000000aa' }));
  sessionStorage.setItem('orion.splash.seen', '1'); sessionStorage.setItem('orion.gate.seen', '1');
});
const p = await ctx.newPage();
await p.goto(BASE, { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(5000);
const out = await p.evaluate(() => {
  const vw = document.documentElement.clientWidth;
  const bad = [];
  document.querySelectorAll('*').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.width > vw + 2 || r.right > vw + 2) {
      const cs = getComputedStyle(el);
      if (cs.position === 'fixed') return;
      bad.push({ sel: el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : ''), w: Math.round(r.width), right: Math.round(r.right), ox: cs.overflowX });
    }
  });
  return { vw, scrollW: document.documentElement.scrollWidth, bodyScrollW: document.body.scrollWidth, bad: bad.slice(0, 18) };
});
console.log('viewport', out.vw, '· scrollWidth', out.scrollW, '· body', out.bodyScrollW);
out.bad.forEach((x) => console.log(`  ${String(x.w).padStart(5)}px  droite ${String(x.right).padStart(5)}  ${x.ox.padEnd(8)} ${x.sel}`));
await b.close();
