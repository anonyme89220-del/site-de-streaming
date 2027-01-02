#!/usr/bin/env bash
# Publie le build sur la branche gh-pages (GitHub Pages, sans workflow).
#
#   GITHUB_TOKEN=ghp_xxx ./scripts/deploy-pages.sh [repo] [branche-cible] [--cname domaine.tld]
#
# Utilisé parce que GitHub refuse qu'un PAT écrive dans .github/workflows/ sans le
# scope « workflow » : cette branche statique demande uniquement le scope « repo ».
#
# « --cname » publie le site sous un nom de domaine à vous : le fichier CNAME part
# dans la branche (sans lui, la reconstruction suivante l'effacerait), le lien
# canonique est injecté dans index.html, et les réglages Pages sont mis à jour par
# l'API. Les enregistrements DNS restent à saisir chez l'acheteur du domaine — le
# script les affiche à la fin.
set -euo pipefail

# Analyse des arguments : deux valeurs de position (repo, branche) et deux options,
# dans n'importe quel ordre. L'ancienne version les lisait par position, ce qui
# faisait disparaître --sans-envoi dès qu'un --cname était présent.
REPO=""
PAGES_BRANCH=""
CNAME=""
DRYRUN=0
CONFIRME=0
CONFIRME_FLAG=0
while [ "$#" -gt 0 ]; do
  case "$1" in
    --cname)
      CNAME="${2:-}"
      shift 2
      ;;
    --sans-envoi)
      DRYRUN=1
      shift
      ;;
    --je-confirme-le-domaine)
      CONFIRME=1
      CONFIRME_FLAG=1
      shift
      ;;
    -*)
      # Un option non reconnue était auparavant avalée en silence : c'est exactement
      # comme ça qu'une simulation a publié son CNAME sur le site en ligne.
      echo "✗ Option inconnue : $1" >&2
      echo "  Attendu : [repo] [branche] [--cname domaine.tld] [--je-confirme-le-domaine] [--sans-envoi]" >&2
      exit 2
      ;;
    *)
      if [ -z "$REPO" ]; then REPO="$1"; elif [ -z "$PAGES_BRANCH" ]; then PAGES_BRANCH="$1"; fi
      shift
      ;;
  esac
done
REPO="${REPO:-site-de-streaming}"
PAGES_BRANCH="${PAGES_BRANCH:-gh-pages}"
# CNAME_DOMAINE=domaine.tld fonctionne aussi, pour les scripts.
CNAME="${CNAME:-${CNAME_DOMAINE:-}}"
CONFIRME=0
[ "${DOMAINE_CONFIRME:-}" = "1" ] && CONFIRME=1
# --je-confirme-le-domaine se lit dans la boucle ; on le signale ici par sécurité.
if [ -n "$CNAME" ] && [ "${CONFIRME_FLAG:-0}" != "1" ] && [ "$DRYRUN" != "1" ]; then
  # Un CNAME publié fait immédiatement basculer le site : GitHub renvoie un 301
  # vers ce domaine pour CHAQUE adresse, y compris github.io. Si le domaine ne
  # pointe pas encore sur Pages, le site est injoignable pour tout le monde —
  # c'est arrivé le 2 janvier 2027. On n'y va que sur confirmation explicite,
  # et seulement si le DNS répond déjà.
  echo "✗ Refusé : « --cname $CNAME » sans confirmation." >&2
  echo "  Un domaine déclaré fait basculer le site tout entier, redirections comprises." >&2
  echo "  1) vérifiez le DNS :  node scripts/domaine.mjs $CNAME" >&2
  echo "  2) relancez avec     :  --cname $CNAME --je-confirme-le-domaine" >&2
  exit 3
fi
if [ -n "$CNAME" ] && [ "$DRYRUN" != "1" ]; then
  resoudre() { python3 - "$1" <<'PYX'
import socket, sys
ips = {'185.199.108.153', '185.199.109.153', '185.199.110.153', '185.199.111.153'}
try:
    got = {a[4][0] for a in socket.getaddrinfo(sys.argv[1], None, socket.AF_INET)}
except Exception as e:
    print(f'IMPOSSIBLE ({e.__class__.__name__})'); sys.exit(0)
print('OK' if got & ips else 'HORS GITHUB : ' + ', '.join(sorted(got)))
PYX
}
  etat="$(resoudre "$CNAME")"
  case "$etat" in
    OK) echo "→ DNS vérifié : $CNAME pointe bien sur GitHub Pages." ;;
    *)  echo "✗ Refusé : $CNAME ne pointe pas encore sur GitHub Pages ($etat)." >&2
        echo "  Saisissez d'abord les enregistrements A chez l'acheteur du domaine." >&2
        exit 3 ;;
  esac
fi
SRC_BRANCH="$(git symbolic-ref --short HEAD)"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

[ -n "${GITHUB_TOKEN:-}" ] || { echo "✗ GITHUB_TOKEN manquant." >&2; exit 1; }

OWNER="$(curl -s "https://api.github.com/user" -H "Authorization: Bearer $GITHUB_TOKEN" \
  | python3 -c 'import sys,json;print(json.load(sys.stdin).get("login",""))' 2>/dev/null)"
[ -n "$OWNER" ] || { echo "✗ Jeton invalide." >&2; exit 1; }

if [ "${ORION_DEJA_CONSTRUIT:-}" != "1" ]; then
  echo "→ Build…"
  npm run build
else
  echo "→ Build déjà fait (ORION_DEJA_CONSTRUIT=1)."
fi

# 404.html (repli SPA) : le fichier vit dans public/404.html et le build le recopie.
# On ne le régénère ici que s'il manque (vieux build, dossier dist incomplet) — sinon
# la branche publiée écraserait la version du dépôt à chaque envoi.
if [ -f dist/404.html ]; then
  echo "→ 404.html : repris du build (public/404.html)"
else
  echo "→ 404.html : absent du build, génération du repli de secours"
fi
if [ ! -f dist/404.html ]; then
cat > dist/404.html <<'HTML'
<!doctype html>
<html lang="fr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>ORION</title>
    <script>
      /* GitHub Pages renvoie ce fichier pour toute route inconnue :
         on réinjecte le chemin demandé dans l'URL de la SPA. */
      (function () {
        var seg = location.pathname.split('/').filter(Boolean);
        var base = location.hostname.endsWith('github.io') && seg.length ? '/' + seg[0] : '';
        var path = location.pathname.slice(base.length) || '/';
        location.replace(base + '/index.html?orion_path=' +
          encodeURIComponent(path + location.search + location.hash));
      })();
    </script>
  </head>
  <body style="background:#07080b;color:#a3abb9;font-family:system-ui;padding:24px">
    <p>Chargement d’ORION…</p>
  </body>
</html>
HTML
fi
touch dist/.nojekyll

# Le fichier CNAME est ce que GitHub Pages lit pour servir le site sous un nom de
# domaine. Il vit dans la branche publiée, que ce script reconstruit entièrement :
# sans ces deux lignes, chaque mise à jour du site perdrait le domaine.
if [ -n "$CNAME" ] && [ "$DRYRUN" != "1" ]; then
  printf '%s\n' "$CNAME" > dist/CNAME
  echo "→ CNAME écrit dans le build : $CNAME"
fi
# En simulation, on n'écrit rien dans dist/ : un CNAME oublié là-partirait au
# prochain vrai déploiement et déclarerait un domaine qui n'est pas le nôtre.

if [ "$DRYRUN" = "1" ]; then
  # On simule la branche publiée à partir du build : rien ne part sur GitHub.
  mkdir -p "$WORK/pages"
  cp -R dist/. "$WORK/pages/"
  [ -n "$CNAME" ] && printf '%s\n' "$CNAME" > "$WORK/pages/CNAME"
else
git clone --quiet --depth 1 --branch "$PAGES_BRANCH" \
  "https://x-access-token:${GITHUB_TOKEN}@github.com/${OWNER}/${REPO}.git" "$WORK/pages" 2>/dev/null \
  || { mkdir -p "$WORK/pages"; git -C "$WORK/pages" init -q; git -C "$WORK/pages" checkout -q --orphan "$PAGES_BRANCH"; }
fi

# La galerie vit SUR cette branche (images/ + data/gallery.json envoyés depuis la
# page /maj-galerie), alors que dist/ ne les connaît pas : sans sauvegarde, chaque
# reconstruction du site effacerait la galerie des visiteurs.
KEEP="$WORK/keep"; mkdir -p "$KEEP/images" "$KEEP/data"
[ -d "$WORK/pages/images" ] && cp -R "$WORK/pages/images/." "$KEEP/images/" 2>/dev/null
[ -f "$WORK/pages/data/gallery.json" ] && cp "$WORK/pages/data/gallery.json" "$KEEP/data/gallery.json"
# Domaine déjà en place sur la branche ? on le garde, même sans --cname cette fois-ci.
[ -f "$WORK/pages/CNAME" ] && cp "$WORK/pages/CNAME" "$KEEP/CNAME"
KEEP_ITEMS=$(python3 -c "import json;print(len(json.load(open('$KEEP/data/gallery.json')).get('items',[])))" 2>/dev/null || echo 0)

find "$WORK/pages" -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
cp -R dist/. "$WORK/pages/"

if [ -n "$(ls -A "$KEEP/images" 2>/dev/null)" ]; then
  mkdir -p "$WORK/pages/images"
  cp -R "$KEEP/images/." "$WORK/pages/images/"
  echo "→ Galerie conservée : $(ls "$WORK/pages/images" | wc -l) image(s)."
fi
if [ "${KEEP_ITEMS:-0}" -gt 0 ]; then
  mkdir -p "$WORK/pages/data"
  cp "$KEEP/data/gallery.json" "$WORK/pages/data/gallery.json"
  echo "→ Manifeste de galerie conservé : $KEEP_ITEMS entrée(s)."
fi

if [ -z "$CNAME" ] && [ -f "$KEEP/CNAME" ]; then
  CNAME="$(tr -d ' \t\r\n' < "$KEEP/CNAME")"
  printf '%s\n' "$CNAME" > "$WORK/pages/CNAME"
  echo "→ Domaine conservé : $CNAME"
fi

# Lien canonique : sans lui, le site est accessible sous deux adresses (le nom
# acheté et anonyme89220-del.github.io/site-de-streaming) et les partageurs
# partagent l'une ou l'autre au hasard. On écrit la bonne dans le HTML publié.
if [ -n "$CNAME" ] && [ -f "$WORK/pages/index.html" ]; then
  python3 - "$WORK/pages/index.html" "$CNAME" <<'PY'
import io, re, sys
chemin, domaine = sys.argv[1], sys.argv[2]
s = io.open(chemin, encoding='utf-8').read()
lien = f'<link rel="canonical" href="https://{domaine}/">'
s = re.sub(r'<link rel="canonical"[^>]*>', '', s)
if '</head>' in s:
    s = s.replace('</head>', f'  {lien}\n  </head>', 1)
    io.open(chemin, 'w', encoding='utf-8').write(s)
    print(f"→ Lien canonique injecté : https://{domaine}/")
PY
fi
if [ "$DRYRUN" = "1" ]; then
  echo "✓ Simulation : dossier prêt dans $WORK/pages (rien n'a été envoyé)."
  find "$WORK/pages" -maxdepth 1 -printf '  %f\n' | sort | head -12
  [ -f "$WORK/pages/CNAME" ] && echo "  CNAME : $(cat "$WORK/pages/CNAME")"
  exit 0
fi
git -C "$WORK/pages" add -A
if git -C "$WORK/pages" diff --cached --quiet; then
  echo "✓ Rien à publier (build identique)."
else
  git -C "$WORK/pages" -c user.name=ORION -c user.email=orion@users.noreply.github.com \
    -c commit.gpgsign=false commit -q -m "build: $(date -u +%Y-%m-%dT%H:%MZ) · ${SRC_BRANCH} $(git rev-parse --short HEAD)"
  git -C "$WORK/pages" push --quiet "https://x-access-token:${GITHUB_TOKEN}@github.com/${OWNER}/${REPO}.git" \
    "HEAD:${PAGES_BRANCH}"
  echo "✓ Publié sur ${PAGES_BRANCH}."
fi

code="$(curl -s -o /dev/null -w '%{http_code}' "https://api.github.com/repos/$OWNER/$REPO/pages" -H "Authorization: Bearer $GITHUB_TOKEN")"
if [ "$code" = "404" ]; then
  echo "→ Pages n'est pas encore activé, tentative…"
  curl -s -X POST "https://api.github.com/repos/$OWNER/$REPO/pages" \
    -H "Authorization: Bearer $GITHUB_TOKEN" -H "Accept: application/vnd.github+json" \
    -d "{\"source\":{\"branch\":\"$PAGES_BRANCH\",\"path\":\"/\"},\"build_type\":\"legacy\"}" >/dev/null || true
fi

if [ -n "$CNAME" ]; then
  # Déclaration du domaine côté Pages. PUT est l'endpoint de mise à jour ; un 204
  # (ou 201 sur une première configuration) signifie que GitHub a pris le nom.
  REP="$(curl -s -o /dev/null -w '%{http_code}' -X PUT "https://api.github.com/repos/$OWNER/$REPO/pages" \
    -H "Authorization: Bearer $GITHUB_TOKEN" -H "Accept: application/vnd.github+json" \
    -d "{\"cname\":\"$CNAME\",\"https_required\":true}")"
  echo "→ Pages configuré pour $CNAME (réponse API : $REP)"
  echo
  echo "   À saisir chez l'acheteur du domaine (OVH, Cloudflare, Namecheap, Gandi…)"
  echo "   « Zone DNS » — une fois ces enregistrements en place, l'adresse répond :"
  echo
  echo "     Type  Nom              Valeur"
  echo "     A     @                185.199.108.153"
  echo "     A     @                185.199.109.153"
  echo "     A     @                185.199.110.153"
  echo "     A     @                185.199.111.153"
  echo "     AAAA  @                2606:50c0:8000::153"
  echo "     AAAA  @                2606:50c0:8001::153"
  echo "     AAAA  @                2606:50c0:8002::153"
  echo "     AAAA  @                2606:50c0:8003::153"
  echo "     CNAME www              $OWNER.github.io"
  echo
  echo "   (TTL 300 secondes suffit. Le « @ » désigne le domaine lui-même.)"
  echo "   Vérification : npm run test:domaine $CNAME"
  echo
  echo "   https://$CNAME"
else
  echo
  echo "   https://$OWNER.github.io/$REPO/"
fi
