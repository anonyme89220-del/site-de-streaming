/* eslint-disable no-console */
/**
 * Audit statique : interdit qu'un hook de 1er niveau soit appelé APRÈS un retour
 * anticipé de 1er niveau dans un même composant. C'est exactement le bug qui a
 * produit l'écran noir : MediaRow rendait `null` avec items=[] (2 hooks) puis
 * utilisait un 3e hook avec les vrais items → « Rendered more hooks than during
 * the previous render » → React démonte l'arbre entier.
 * Usage : node scripts/hooks-audit.mjs
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const HOOK = /\buse(State|Effect|Ref|Memo|Callback|LayoutEffect|Context|Reducer|Id|SyncExternalStore)\s*\(/;
const EARLY_RETURN = /^ {2}(if\s*\(.*\)\s*)?return\b/;

function walk(dir, acc = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, acc);
    else if (/\.(jsx|tsx|js|ts)$/.test(entry)) acc.push(full);
  }
  return acc;
}

let problems = 0;
let scanned = 0;

for (const file of walk('src')) {
  const lines = readFileSync(file, 'utf8').split('\n');
  scanned += 1;
  // on repère les corps de composants/fonctions : dès qu'on voit un hook ou un
  // retour de 1er niveau, on note l'évènement dans le composant courant.
  let currentFn = null;
  const events = new Map(); // nom de fonction → [{kind, line, text}]
  let depth = 0;

  lines.forEach((line, i) => {
    const fnMatch = line.match(/^\s*(?:export\s+default\s+)?function\s+([A-Za-z0-9_$]+)\s*\(/) || line.match(/^\s*const\s+([A-Za-z0-9_$]+)\s*=\s*\([^)]*\)\s*=>/);
    if (fnMatch && depth <= 1) { currentFn = fnMatch[1]; if (!events.has(currentFn)) events.set(currentFn, []); }
    const before = depth;
    depth += (line.match(/\{/g) || []).length - (line.match(/\}/g) || []).length;
    if (!currentFn) return;
    // hook ou retour au niveau du corps de la fonction (indentation 2)
    const isTopLevel = before === 1;
    if (isTopLevel && HOOK.test(line)) events.get(currentFn).push({ kind: 'hook', line: i + 1, text: line.trim().slice(0, 64) });
    if (EARLY_RETURN.test(line) && isTopLevel) events.get(currentFn).push({ kind: 'return', line: i + 1, text: line.trim().slice(0, 64) });
    if (depth <= 0) currentFn = null; // fin du corps de la fonction
  });

  for (const [fn, list] of events) {
    const firstReturn = list.findIndex((e) => e.kind === 'return');
    if (firstReturn === -1) continue;
    const hookAfter = list.slice(firstReturn + 1).find((e) => e.kind === 'hook');
    if (hookAfter) {
      problems += 1;
      console.log(`✗ ${file} → ${fn}()`);
      console.log(`    retour anticipé L${list[firstReturn].line} : ${list[firstReturn].text}`);
      console.log(`    hook après     L${hookAfter.line} : ${hookAfter.text}`);
    }
  }
}

if (problems) {
  console.log(`\n${problems} composant(s) à corriger : un hook ne doit jamais suivre un retour anticipé.`);
  process.exit(1);
}
console.log(`✓ ordre des hooks valide (${scanned} fichiers analysés)`);
