#!/usr/bin/env bash
# Publie le build sur la branche gh-pages (GitHub Pages, sans workflow).
#
#   GITHUB_TOKEN=ghp_xxx ./scripts/deploy-pages.sh [repo] [branche-cible]
#
# Utilisé parce que GitHub refuse qu'un PAT écrive dans .github/workflows/ sans le
# scope « workflow » : cette branche statique demande uniquement le scope « repo ».
set -euo pipefail

REPO="${1:-site-de-streaming}"
PAGES_BRANCH="${2:-gh-pages}"
SRC_BRANCH="$(git symbolic-ref --short HEAD)"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

[ -n "${GITHUB_TOKEN:-}" ] || { echo "✗ GITHUB_TOKEN manquant." >&2; exit 1; }

OWNER="$(curl -s "https://api.github.com/user" -H "Authorization: Bearer $GITHUB_TOKEN" \
  | python3 -c 'import sys,json;print(json.load(sys.stdin).get("login",""))' 2>/dev/null)"
[ -n "$OWNER" ] || { echo "✗ Jeton invalide." >&2; exit 1; }

echo "→ Build…"
npm run build

echo "→ 404.html (fallback SPA) + .nojekyll"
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
touch dist/.nojekyll

git clone --quiet --depth 1 --branch "$PAGES_BRANCH" \
  "https://x-access-token:${GITHUB_TOKEN}@github.com/${OWNER}/${REPO}.git" "$WORK/pages" 2>/dev/null \
  || { mkdir -p "$WORK/pages"; git -C "$WORK/pages" init -q; git -C "$WORK/pages" checkout -q --orphan "$PAGES_BRANCH"; }

# La galerie vit SUR cette branche (images/ + data/gallery.json envoyés depuis la
# page /maj-galerie), alors que dist/ ne les connaît pas : sans sauvegarde, chaque
# reconstruction du site effacerait la galerie des visiteurs.
KEEP="$WORK/keep"; mkdir -p "$KEEP/images" "$KEEP/data"
[ -d "$WORK/pages/images" ] && cp -R "$WORK/pages/images/." "$KEEP/images/" 2>/dev/null
[ -f "$WORK/pages/data/gallery.json" ] && cp "$WORK/pages/data/gallery.json" "$KEEP/data/gallery.json"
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
echo
echo "   https://$OWNER.github.io/$REPO/"
