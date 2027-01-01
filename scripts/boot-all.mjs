/* eslint-disable no-console */
/** Lance scripts/boot.mjs (bundle) sur chaque route et agrège le résultat. */
import { spawnSync } from 'node:child_process';

const ROUTES = ['/', '/profils', '/extraits', '/plateforme/netflix', '/films', '/series', '/tv', '/sagas', '/galerie', '/maj-galerie', '/recherche', '/ma-liste', '/ma-liste/films', '/tv/watch/tf1', '/title/movie/646903', '/title/tv/1396'];
let failed = 0;
for (const r of ROUTES) {
  const res = spawnSync(process.execPath, ['scripts/boot.mjs', r], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const out = ((res.stdout || '') + (res.stderr || '')).trim().split('\n').filter((l) => l && !/^(Warning:|\(node|ExperimentalWarning|.*trace-warnings|\u26a0\ufe0f React Router Future Flag)/.test(l));
  out.forEach((l) => console.log(l));
  if (res.status !== 0) failed++;
}
console.log(failed ? `\n✗ ${failed}/${ROUTES.length} route(s) en échec` : `\n✓ ${ROUTES.length} routes démarrent sans crash`);
process.exit(failed ? 1 : 0);
