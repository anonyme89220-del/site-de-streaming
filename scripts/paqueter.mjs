/* Fabrique une copie autonome du site : ce que voit un visiteur, plus les images
   de la galerie, plus un petit serveur pour lancer le dossier d'un clic.
   Usage : node scripts/paqueter.mjs [--depuis <dossier-public>] [--sans-zip]    */
import { existsSync, readFileSync, mkdirSync, rmSync, writeFileSync, cpSync, statSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RACINE = execSync('git rev-parse --show-toplevel', { encoding: 'utf8' }).trim();
const entree = (p) => `${RACINE}/${p}`;
const args = process.argv.slice(2);
const SANS_ZIP = args.includes('--sans-zip');
const iDepuis = args.indexOf('--depuis');
const SOURCE = iDepuis >= 0 ? args[iDepuis + 1] : entree('.test/pages');
const CIBLE = entree('sortie/orion-site');

const exigible = (chemin, quoi) => {
  if (!existsSync(chemin)) {
    console.error(`✗ Il manque ${quoi} (${chemin}). Lancez « npm run build » d'abord.`);
    process.exit(1);
  }
};

exigible(entree('dist/index.html'), 'le site construit');
exigible(`${SOURCE}/images`, 'les images publiées de la galerie');

const manifeste = JSON.parse(readFileSync(`${SOURCE}/data/gallery.json`, 'utf8'));
const nbImages = readFileSync(`${SOURCE}/data/gallery.json`, 'utf8') ? manifeste.count : 0;

console.log(`→ Construction du dossier ${CIBLE}`);
rmSync(CIBLE, { recursive: true, force: true });
mkdirSync(CIBLE, { recursive: true });

// 1. Le site lui-même (build le plus récent).
for (const nom of ['index.html', '404.html', 'assets', 'favicon.svg', 'avatars', 'logos', 'platforms', 'fonts']) {
  if (existsSync(entree(`dist/${nom}`))) cpSync(entree(`dist/${nom}`), `${CIBLE}/${nom}`, { recursive: true });
}
// 2. La galerie : les images vivent sur la branche publiée, pas dans le build.
cpSync(`${SOURCE}/images`, `${CIBLE}/images`, { recursive: true });
mkdirSync(`${CIBLE}/data`, { recursive: true });
cpSync(`${SOURCE}/data/gallery.json`, `${CIBLE}/data/gallery.json`);

// 3. Un serveur local minimal, avec repli sur index.html (routes du site).
writeFileSync(`${CIBLE}/servir.py`, `#!/usr/bin/env python3
# Sert le dossier ORION sur http://127.0.0.1:8080 — et recharge la bonne page
# quand on colle une adresse de route (/films, /title/123) directement.
import http.server, socketserver, os, sys, webbrowser, threading

os.chdir(os.path.dirname(os.path.abspath(__file__)))
port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080

class Serveur(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        chemin = self.translate_path(self.path)
        if not os.path.exists(chemin):
            self.path = '/'                      # route du site : c'est l'app qui décide
            return http.server.SimpleHTTPRequestHandler.do_GET(self)
        if os.path.isdir(chemin) and not os.path.exists(os.path.join(chemin, 'index.html')):
            self.path = '/'
            return http.server.SimpleHTTPRequestHandler.do_GET(self)
        return http.server.SimpleHTTPRequestHandler.do_GET(self)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')   # pour voir vos changements tout de suite
        http.server.SimpleHTTPRequestHandler.end_headers(self)

    def log_message(self, *a):
        pass

class Reuse(socketserver.TCPServer):
    allow_reuse_address = True

with Reuse(('127.0.0.1', port), Serveur) as httpd:
    url = f'http://127.0.0.1:{port}/'
    print(f'ORION est prêt : {url}   (Ctrl+C pour arrêter)')
    threading.Timer(0.8, lambda: webbrowser.open(url)).start()
    httpd.serve_forever()
`);

writeFileSync(`${CIBLE}/servir.mjs`, `// Sans Python ? Node fait l'affaire : node servir.mjs [port]
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, resolve } from 'node:path';

const racine = resolve(new URL('.', import.meta.url).pathname);
const port = Number(process.argv[2]) || 8080;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };

createServer(async (req, res) => {
  try {
    const propre = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let chemin = join(racine, propre);
    let st = await stat(chemin).catch(() => null);
    if (!st || st.isDirectory()) chemin = join(racine, 'index.html');   // route du site
    const corps = await readFile(chemin);
    res.writeHead(200, { 'content-type': TYPES[extname(chemin)] || 'application/octet-stream',
      'cache-control': 'no-store' });
    res.end(corps);
  } catch {
    res.writeHead(500).end('erreur locale');
  }
}).listen(port, '127.0.0.1', () => console.log(\`ORION est prêt : http://127.0.0.1:\${port}/\`));
`);

writeFileSync(`${CIBLE}/servir.bat`, `@echo off
rem Double-cliquez sous Windows.
cd /d "%~dp0"
where python >nul 2>nul && (python servir.py & goto fin)
where py >nul 2>nul && (py servir.py & goto fin)
where node >nul 2>nul && (node servir.mjs & goto fin)
echo ni Python ni Node n'est installe sur ce poste.
echo Ouvrez le dossier sur n'importe quel hebergement web (glisser-deposer suffit).
pause
:fin
`);

writeFileSync(`${CIBLE}/servir.command`, `#!/bin/sh
# Double-cliquez sous macOS.
cd "$(dirname "$0")"
if command -v python3 >/dev/null; then python3 servir.py
elif command -v node >/dev/null; then node servir.mjs
else echo "Ni Python ni Node : deposez le dossier sur un hebergement web."; read -r; fi
`);

writeFileSync(`${CIBLE}/servir.sh`, `#!/bin/sh
cd "$(dirname "$0")"
if command -v python3 >/dev/null; then exec python3 servir.py "$@"; fi
if command -v node >/dev/null; then exec node servir.mjs "$@"; fi
echo "Ni Python ni Node : deposez le dossier sur un hebergement web."
`);
execSync(`chmod +x "${CIBLE}/servir.command" "${CIBLE}/servir.sh" "${CIBLE}/servir.py"`, { stdio: 'ignore' });

writeFileSync(`${CIBLE}/README.txt`, `ORION — copie complète du site (${new Date().toLocaleDateString('fr-FR')})
=============================================================================

POUR LE REGARDER SUR VOTRE POSTE
  1. dézippez le dossier n'importe où (bureau, clé USB, dossier « Sites ») ;
  2. double-cliquez sur :
        servir.bat      sous Windows
        servir.command  sous macOS
        ./servir.sh     sous Linux
  3. le site s'ouvre sur http://127.0.0.1:8080/

  Rien d'installé ? Ouvrez un terminal dans le dossier et tapez
        python3 servir.py        (ou : node servir.mjs)

  N'ouvrez PAS index.html en double-cliquant dessus : les navigateurs
  interdisent le chargement d'un module JavaScript depuis un fichier local.
  Il faut passer par l'adresse http://127.0.0.1:8080/ — c'est ce que font
  les scripts ci-dessus.

CE QUE LA COPIE CONTIENT
  ${nbImages} images de la galerie .............. dossier images/ + data/gallery.json
  l'interface, les styles, le code ...... dossier assets/
  les logos de plateformes .............. dossier platforms/, logos/
  les avatars ........................... dossier avatars/
  le deuil de secours des liens directs.. 404.html

CE QUI DEMANDE INTERNET
  Les films, séries, affiches, notes et épisodes viennent de l'API TMDB, et
  les vidéos d'un lecteur tiers : sans connexion, le site s'affiche mais le
  catalogue reste vide. Tout le reste (interface, galerie, vos profils) est
  dans le dossier et fonctionne hors ligne.

  Vos profils, votre liste et vos positions de lecture sont enregistrés dans le
  NAVIGATEUR, pas dans le dossier : ils ne voyagent pas avec la copie.

POUR LE METTRE EN LIGNE AILLEURS
  Deposez le contenu du dossier tel quel sur n'importe quel hébergement
  statique (Netlify, Cloudflare Pages, Vercel, un Apache, une clé USB sur un
  poste de démo). Le dossier peut être à la racine du domaine ou dans un
  sous-dossier : le site s'adapte tout seul.
  Si l'hébergeur ne connaît pas les routes du site, copiez index.html sous le
  nom 404.html (c'est déjà fait ici) : le lien demandé est alors restauré.

POUR LE REGENERER DEPUIS LE CODE
  npm install
  npm run build
  npm run paquet
  -> sortie/orion-site.zip
`);

const octets = execSync(`du -sk "${CIBLE}" | cut -f1`, { encoding: 'utf8' }).trim();
console.log(`→ Dossier prêt : ${CIBLE} (${(Number(octets) / 1024).toFixed(1)} Mo, ${nbImages} images)`);

let zip = '';
if (!SANS_ZIP) {
  zip = entree('sortie/orion-site.zip');
  rmSync(zip, { force: true });
  execSync(`cd "${RACINE}/sortie" && zip -qr orion-site.zip orion-site`, { stdio: 'inherit' });
  const zo = statSync(zip).size;
  console.log(`→ Archive : ${zip} (${(zo / 1024 / 1024).toFixed(1)} Mo)`);
}
console.log(`\nPour tester la copie : node scripts/routes.mjs --dossier "${CIBLE}"`);
export { CIBLE, zip };
