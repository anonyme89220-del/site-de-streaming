#!/usr/bin/env bash
# Pousse ORION sur GitHub et crée le dépôt s'il n'existe pas.
#
#   GITHUB_TOKEN=github_pat_xxx ./scripts/push-github.sh [nom-du-depot] [public|private]
#   Défaut : site-de-streaming (dépôt déjà créé sur le compte GitHub).
#
# Le jeton n'est JAMAIS écrit dans .git/config : il n'est utilisé que le temps de
# la commande push, puis la remote est réécrite avec une URL propre.
set -euo pipefail

REPO="${1:-site-de-streaming}"
VISIBILITY="${2:-public}"
BRANCH="$(git symbolic-ref --short HEAD)"
API="https://api.github.com"

if [ -z "${GITHUB_TOKEN:-}" ]; then
  echo "✗ GITHUB_TOKEN manquant." >&2
  echo "   GITHUB_TOKEN=... ./scripts/push-github.sh $REPO $VISIBILITY" >&2
  exit 1
fi

auth=(-H "Authorization: Bearer $GITHUB_TOKEN" -H "Accept: application/vnd.github+json" -H "X-GitHub-Api-Version: 2022-11-28")

OWNER="$(curl -s "$API/user" "${auth[@]}" \
  | python3 -c 'import sys,json;print(json.load(sys.stdin).get("login",""))' 2>/dev/null)"
if [ -z "$OWNER" ]; then
  echo "✗ Jeton invalide, expiré, ou réseau inaccessible." >&2
  exit 1
fi
echo "→ Compte : $OWNER · dépôt : $REPO ($VISIBILITY)"

code="$(curl -s -o /dev/null -w '%{http_code}' "$API/repos/$OWNER/$REPO" "${auth[@]}")"
if [ "$code" = "404" ]; then
  echo "→ Création du dépôt…"
  curl -sf -X POST "$API/user/repos" "${auth[@]}" \
    -d "{\"name\":\"$REPO\",\"description\":\"ORION — streaming films, séries, sagas & TV en direct (TMDB + Fluxora)\",\"private\":$([ "$VISIBILITY" = "private" ] && echo true || echo false),\"has_issues\":true,\"has_wiki\":false}" \
    >/dev/null
  sleep 3
elif [ "$code" != "200" ]; then
  echo "✗ Vérification du dépôt impossible (HTTP $code)." >&2
  exit 1
fi

git -c commit.gpgsign=false add -A
if ! git diff --cached --quiet; then
  git -c commit.gpgsign=false commit -m "chore: fichiers de déploiement"
fi

git remote remove origin 2>/dev/null || true
git push --quiet "https://x-access-token:${GITHUB_TOKEN}@github.com/${OWNER}/${REPO}.git" "$BRANCH":"$BRANCH"
git remote add origin "https://github.com/${OWNER}/${REPO}.git"

echo
echo "✓ Poussé : https://github.com/$OWNER/$REPO"
echo "  Pages :  Settings → Pages → Source « GitHub Actions »"
echo "  puis   https://$OWNER.github.io/$REPO/"
