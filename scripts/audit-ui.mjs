/* eslint-disable no-console */
/**
 * Audit d'interface dans un vrai navigateur : cherche les défauts qu'on ne voit
 * qu'au rendu — texte tronqué, élément sorti du viewport, chevauchement avec
 * l'en-tête collant, cible trop petite, défilement horizontal parasite.
 *
 *   node scripts/audit-ui.mjs [url de base] [largeur] [hauteur]
 */
import { chromium } from 'playwright';

const BASE = process.argv[2] || 'http://127.0.0.1:4173/';
const W = Number(process.argv[3] || 1568);
const H = Number(process.argv[4] || 787);

const ROUTES = ['', 'films', 'series', 'tv', 'extraits', 'recherche?q=dune', 'ma-liste', 'sagas', 'galerie', 'maj-galerie', 'profils', 'plateforme/netflix', 'title/tv/230003'];
const MIN_TAP = 28;

const browser = await chromium.launch();
let issues = 0;

for (const route of ROUTES) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H } });
  await ctx.addInitScript(() => {
    localStorage.setItem('orion.profiles.v1', JSON.stringify({
      profiles: [{ id: '00000000-0000-4000-8000-0000000000aa', name: 'Alex', avatar: '43d08900-594c-11ed-b8c4-0ed5d266c077', kid: false }],
      current: '00000000-0000-4000-8000-0000000000aa',
    }));
    sessionStorage.setItem('orion.splash.seen', '1');
    sessionStorage.setItem('orion.gate.seen', '1');
  });
  const page = await ctx.newPage();
  await page.goto(new URL(route, BASE).href, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(route === 'extraits' ? 6000 : 3500);

  const report = await page.evaluate(({ w, h, minTap }) => {
    const header = document.querySelector('.site-header')?.getBoundingClientRect();
    const out = { clipped: [], overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth, underHeader: [], tiny: [], offscreen: [] };
    const name = (el) => `${el.tagName.toLowerCase()}.${(typeof el.className === 'string' ? el.className : '').trim().split(/\s+/).slice(0, 2).join('.')}`;

    document.querySelectorAll('body *').forEach((el) => {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      if (r.top > h || r.bottom < 0) return;                       // hors écran, on verra au scroll

      // 1. texte tronqué : l'élément peut contenir du texte ET le dépasse
      const hasOwnText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (hasOwnText) {
        const clipsX = el.scrollWidth > el.clientWidth + 2 && cs.overflowX !== 'auto' && cs.overflowX !== 'scroll';
        const clipsY = el.scrollHeight > el.clientHeight + 2 && cs.overflowY !== 'auto' && cs.overflowY !== 'scroll';
        // Une troncature voulue (points de suspension ou lignes bornées) n'est pas un défaut.
        const ellipsis = cs.textOverflow === 'ellipsis';
        const clamp = cs.webkitLineClamp && cs.webkitLineClamp !== 'none';
        if ((clipsX && !ellipsis && !clamp) || (clipsY && !clamp)) {
          out.clipped.push(`${name(el)} «${el.textContent.trim().slice(0, 26)}» ${el.scrollWidth}>${el.clientWidth || '-'} ${clipsX ? 'X' : ''}${clipsY ? 'Y' : ''}`);
        }
      }
      // 2. contenu passé sous l'en-tête collant. On ignore les conteneurs pleine page
      // (ils commencent à 0 par nature) et les calques purement décoratifs.
      const decorative = cs.pointerEvents === 'none' || /hero-bg|hero-scrim|hero-vignette|hero-media|plat-glow|app-shell|app-main|rows-stack/.test(name(el));
      const isContainer = r.height > h * 0.6;
      if (header && r.top < header.bottom - 2 && !el.closest('.site-header') && cs.position !== 'fixed' && !decorative && !isContainer) {
        const ownText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
        if (ownText && r.height > 10) out.underHeader.push(`${name(el)} «${el.textContent.trim().slice(0, 22)}» haut=${Math.round(r.top)} (en-tête bas=${Math.round(header.bottom)})`);
      }
      // 3. cible minuscule
      if ((el.tagName === 'BUTTON' || el.tagName === 'A' || el.tagName === 'SELECT' || el.tagName === 'INPUT') && (r.height < minTap || r.width < minTap)) {
        out.tiny.push(`${name(el)} ${Math.round(r.width)}x${Math.round(r.height)}`);
      }
      // 4. sortie du viewport — légitime dans un conteneur qui défile horizontalement
      const inScroller = (() => {
        for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
          const c = getComputedStyle(n);
          if (c.overflowX === 'auto' || c.overflowX === 'scroll') return true;
        }
        return false;
      })();
      if (r.right > w + 2 && cs.position !== 'fixed' && !inScroller) out.offscreen.push(`${name(el)} droite=${Math.round(r.right)} (écran ${w})`);
    });
    out.clipped = out.clipped.slice(0, 6);
    out.underHeader = out.underHeader.slice(0, 6);
    out.tiny = out.tiny.slice(0, 6);
    out.offscreen = out.offscreen.slice(0, 6);
    return out;
  }, { w: W, h: H, minTap: MIN_TAP });

  const flags = [];
  if (report.overflowX > 1) flags.push(`défilement horizontal ${report.overflowX}px`);
  if (report.underHeader.length) flags.push(`sous l'en-tête : ${report.underHeader.join(' | ')}`);
  if (report.clipped.length) flags.push(`texte tronqué : ${report.clipped.join(' | ')}`);
  if (report.tiny.length) flags.push(`cibles < ${MIN_TAP}px : ${report.tiny.join(' | ')}`);
  if (report.offscreen.length) flags.push(`hors écran : ${report.offscreen.join(' | ')}`);

  if (flags.length) {
    issues += 1;
    console.log(`\n⚠ /${route}`);
    flags.forEach((f) => console.log('   ', f));
  } else {
    console.log(`✓ /${route || ''} — rien à signaler`);
  }
  await ctx.close();
}

await browser.close();
console.log(`\n${ROUTES.length - issues}/${ROUTES.length} routes propres à ${W}×${H}`);
process.exit(issues ? 1 : 0);
