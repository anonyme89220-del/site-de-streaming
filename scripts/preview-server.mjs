/* eslint-disable no-console */
/**
 * Serveur de prévisualisation : sert dist/ avec un repli SPA (comme GitHub Pages
 * et son 404.html), pour pouvoir tester les vraies routes en local.
 *   node scripts/preview-server.mjs [port]
 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';

const ROOT = resolve(process.cwd(), 'dist');
const PORT = Number(process.argv[2] || 4173);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.map': 'application/json',
};

async function tryFile(path) {
  try {
    const info = await stat(path);
    return info.isFile() ? path : null;
  } catch { return null; }
}

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const clean = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
  let file = await tryFile(join(ROOT, clean));
  if (!file) file = await tryFile(join(ROOT, clean, 'index.html'));
  // repli SPA : toute route inconnue renvoie l'app, comme le 404.html de Pages
  if (!file) file = await tryFile(join(ROOT, 'index.html'));
  if (!file) { res.writeHead(404).end('introuvable'); return; }
  let body = await readFile(file);
  // Sur une route profonde, le HTML est servi par repli SPA : or le build utilise
  // base './' (pour marcher aussi sous /<repo>/). Sans réécriture, le navigateur
  // chercherait /plateforme/netflix/assets/index.js et recevrait du HTML.
  // GitHub Pages, lui, repasse par /?orion_path=… — d'où ce correctif local.
  if (file.endsWith('index.html') && clean.includes('/') && clean !== '/index.html') {
    body = Buffer.from(body.toString('utf8').replace(/"\.\/(assets|favicon|avatars|data|platforms|logos)\//g, '"/$1/'));
  }
  res.writeHead(200, {
    'Content-Type': TYPES[extname(file)] || 'application/octet-stream',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}).listen(PORT, '0.0.0.0', () => console.log(`prévisualisation sur http://0.0.0.0:${PORT} (racine ${ROOT})`));
