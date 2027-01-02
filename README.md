# ORION — plateforme de streaming (films · séries · sagas · TV en direct)

Site de streaming **front-end complet**, design sombre « cinéma » épuré, propulsé par :

- **TMDB API v3** — catalogue, métadonnées FR, tendances, collections (sagas), recherche
- **Fluxora** — lecteur vidéo (embed Zenix, clé PK V2) + **API publique des chaînes TV en direct**
- **React 18 + Vite 6 + React Router 6** — aucune base de données, aucun backend obligatoire

> ⚠️ ORION n'héberge aucun fichier vidéo. Les flux sont servis par Fluxora, les métadonnées par TMDB.

---

## ✨ Fonctionnalités

| Page | Route | Contenu |
| --- | --- | --- |
| Accueil | `/` | Héro cinématique auto-rotatif (7 à la une), Top 10 classé, dernières sorties, films/séries populaires, accès rapides, chaînes TV en direct, reprise de lecture |
| Films | `/films` | Grille paginée + filtres genres / année / tri (populaire, récent, mieux noté, A→Z) |
| Séries | `/series` | Idem, type `tv` |
| TV en direct | `/tv` | **~1 000 chaînes** (catalogue Fluxora), recherche instantanée, filtres pays + thème, mise en avant |
| Lecture TV | `/tv/watch/:slug` | iframe `/embed/tv/{slug}`, chaînage précédent/suivant, rail de chaînes voisines |
| Sagas | `/sagas` | 21 collections TMDB (Marvel, Star Wars, Harry Potter, Dune, John Wick…), films triés par date de sortie, dépliage animé |
| Fiche titre | `/title/:type/:id` | Backdrop, infos, casting, fiche technique, bande-annonce YouTube, onglets, sélecteur de saisons/épisodes, VF/VO, ajout à ma liste |
| Regarder | `/watch/:type/:id` | Lecteur Fluxora plein cadre, VF/VO, enchaînement d'épisodes S/E, sauvegarde de progression |
| Recherche | `/recherche?q=` | Onglets Tout / Films / Séries / Chaînes TV |
| Ma liste | `/ma-liste` | Favoris + lecture en cours, persistés en `localStorage` |

Recherche globale en overlay (**Ctrl/⌘ + K**), header translucide qui se densifie au scroll, entièrement responsive (mobile → 4K), `prefers-reduced-motion` respecté.

## 🚀 Démarrage

```bash
npm install
npm run dev          # http://localhost:5173
```

### Scripts

```bash
npm run build        # production → dist/
npm run preview      # sert le build
npm run smoke        # rend les 11 routes (React 18 SSR) et vérifie qu'aucune ne plante
npm run test:ui      # jsdom : gestes des rails (glisser, molette, clavier), logos, thèmes
npm run test:app     # jsdom : monte l'app complète avec un faux backend et vérifie l'écran
npm run check        # build + smoke + test:ui + test:app
node scripts/live-bundle.mjs [url] [route]
                     # exécute le bundle RÉELLEMENT publié (réseau réel) dans jsdom
```

> Le SSR ne suffit pas : `useEffect` n'y tourne pas, donc l'état « données reçues »
> n'est jamais rendu — c'est ce trou qui a laissé passer un écran noir en production.
> `test:app` et `live-bundle.mjs` couvrent ce chemin.

## 🔧 Configuration

Tout est centralisé dans [`src/config.js`](src/config.js) :

| Variable | Rôle |
| --- | --- |
| `TMDB_API_KEY` | Clé API v3 TMDB (catalogue + images) |
| `FLUXORA_PK` | Clé PK V2 Fluxora → mode premium du lecteur Zenix |

URL du lecteur :

```
https://fluxora.sbs/embed/zenix?tmdb=ID&type=movie&lang=vf&pk=CLE_PK_V2
https://fluxora.sbs/embed/zenix?tmdb=ID&type=tv&season=1&episode=1&lang=vf&pk=CLE_PK_V2
https://fluxora.sbs/embed/tv/{slug}
```

APIs Fluxora publiques utilisées (CORS ouvert, aucune clé) :

- `GET /api/tv/channels?page=1&per_page=100` → `{ success, data[{slug,name,category,country,logo,embed_url,active}], pagination }`
- `GET /api/tv/logo/{slug}.svg` → logo généré si l'origine est absente
- `GET /api/releases`, `GET /api/catalogue`, `GET /api/calendar` (exploitables pour un fil « nouveautés »)
- `GET /api/embed-player/availability?tmdb=&type=&season=&episode=` (VF/VO vérifiés)

> Vérifié le 2027-01-01 : `/api/tv/channels` annonce `total: 999`,
> `total_pages: 10` (per_page=100) — `src/lib/fluxora.js` charge les 10 pages
> (garde-fou : 15 pages maximum) et met le résultat en cache module. La page
> d'accueil Fluxora mentionne « 21 355 chaînes » : ce chiffre n'est pas celui
> renvoyé par l'API publique testée ici.

### Sécurité des clés

Dans cette version, les clés vivent dans le bundle client car TMDB autorise les clés
`api_key` publiques et que Fluxora conçoit le PK comme une clé d'intégration de site.
Pour un déploiement à forte audience, déplacez `TMDB_API_KEY` derrière une fonction
serverless (Netlify/Vercel/Cloudflare Worker) qui relaie les appels TMDB, et laissez
seule la clé `FLUXORA_PK` côté client.

### Celyntor Network (emplacement prêt, inactif)

`https://celyntor.xyz/api/network/creator/reference` répond aujourd'hui
`401 {"error":"Accès privé. Copiez un nouveau prompt depuis Celyntor."}` : cet endpoint
est réservé aux créateurs et s'authentifie avec un **prompt copié depuis l'interface
Celyntor**, pas avec une clé API. La clé `d648aed…` est une clé **TMDB**, elle n'y donne
aucun accès.

Le branchement est déjà écrit dans [`src/lib/celyntor.js`](src/lib/celyntor.js) :
renseigne `CELNTOR.prompt` (et/ou `CELNTOR.token`) dans `src/config.js` → une rangée
« Sélection Celyntor » apparaît sur l'accueil, sans autre modification. Tant que le
champ est vide, aucune requête n'est émise et rien ne s'affiche.

## 🐙 Mise sur GitHub

```bash
# jeton fine-grained requis : Contents = Read and Write
# (+ Administration = Read and Write seulement si le dépôt doit être créé)
GITHUB_TOKEN=github_pat_xxxxxxxx ./scripts/push-github.sh site-de-streaming public
```

Diagnostic de permissions déjà effectué sur ce compte : un jeton **Contents = Read-only**
lit le dépôt (`info/refs` → 200, `branches` → 200) mais GitHub refuse l'écriture
(`git-receive-pack` → 403, `POST /git/refs` → 403, `PUT /contents/…` → 403) et la
création de dépôt (`POST /user/repos` → 403). Il faut donc **Contents : Read and write**.

Le script lit le login du jeton, **crée le dépôt s'il n'existe pas**, pousse la branche
courante, puis réécrit `origin` avec une URL propre (le jeton n'est jamais stocké dans
`.git/config`). Alternative manuelle :

```bash
git init -b main && git add -A
git commit -m "feat: ORION — streaming (TMDB + Fluxora)"
git remote add origin https://github.com/<owner>/site-de-streaming.git
git push -u origin main

# ou sans réseau local : bundle git complet (histoire vérifiée « complete »)
git clone /chemin/orion-main.bundle site-de-streaming && cd site-de-streaming
git remote add origin https://github.com/<owner>/site-de-streaming.git && git push -u origin main
```

## 🗂️ Structure

```
orion-stream/
├── index.html
├── vite.config.js
├── public/
│   └── favicon.svg
├── deploy/
│   └── github-pages-deploy.yml   # workflow Pages (à copier dans .github/workflows/)
├── scripts/
│   ├── smoke.jsx           # rendu des 11 routes
│   ├── push-github.sh      # création du repo + push de main
│   └── deploy-pages.sh     # publication dist/ sur gh-pages
└── src/
    ├── main.jsx            # montage + reprise de deep-link
    ├── App.jsx             # routes
    ├── config.js           # clés & sagas
    ├── styles.css          # design system complet
    ├── lib/
    │   ├── tmdb.js         # client TMDB
    │   ├── fluxora.js      # embeds + catalogue TV
    │   └── celyntor.js     # point d'intégration optionnel (401 → no-op)
    ├── context/
    │   └── LibraryContext.jsx  # favoris, progression, VF/VO (localStorage)
    ├── components/
    │   ├── Header.jsx  Footer.jsx  Layout.jsx
    │   ├── Hero.jsx  MediaCard.jsx  MediaRow.jsx
    │   └── Player.jsx  ChannelCard.jsx
    └── pages/
        ├── Home.jsx  Catalog.jsx  Detail.jsx  Watch.jsx
        ├── TV.jsx  TVWatch.jsx  Sagas.jsx  Search.jsx
        └── MyList.jsx  NotFound.jsx
```

## 🌐 Déploiement

**En ligne :** l'adresse GitHub Pages du dépôt (branche `gh-pages`). Elle se lit
toute seule : `scripts/site.mjs` déduit `OWNER`/`REPO` du dépôt distant `origin`, et le
site publié déduit le compte depuis l'URL du navigateur. **Renommer le compte GitHub ne
donc rien casser ici** — il suffit de rebuilder.
Adresse actuelle : https://anonyme89220-del.github.io/site-de-streaming/ .

Renommer le compte (à faire dans github.com → Settings → Account → *Change username*) :

```bash
npm run build                    # le bundle recalcule l'adresse depuis l'URL
bash scripts/deploy-pages.sh site-de-streaming gh-pages --sans-envoi   # simulation
bash scripts/deploy-pages.sh site-de-streaming gh-pages                # envoi réel
node scripts/verify-live.mjs https://NOUVEAU-COMPTE.github.io/site-de-streaming/
```

```bash
GITHUB_TOKEN=ghp_xxx ./scripts/deploy-pages.sh site-de-streaming gh-pages      # sans domaine perso
GITHUB_TOKEN=ghp_xxx ./scripts/deploy-pages.sh site-de-streaming gh-pages \
     --cname orion-stream.tv --je-confirme-le-domaine                          # seulement si le DNS pointe déjà vers Pages
```

`--cname` refuse d'écrire quoi que ce soit si le domaine ne résout pas encore vers GitHub
Pages (185.199.108.153 → .111.153) : un `CNAME` posé avant le DNS fait partir tout le site
en 301 vers une adresse morte, et tous les liens directs avec lui.

Le script fait `npm run build`, génère le `404.html` de repli SPA, publie `dist/` sur
`gh-pages` (commit sauté si le build est identique) et active Pages si besoin.
Il n'utilise que le scope **`repo`**.


### Alternative : workflow Actions

Le workflow de déploiement est fourni dans
[`deploy/github-pages-deploy.yml`](deploy/github-pages-deploy.yml) (push sur `main` → build → Pages).
Il n'est **pas** placé dans `.github/workflows/` car GitHub refuse qu'un Personal Access
Token y écrive sans le scope `workflow`. Pour l'installer :

- **Via l'interface web (recommandé, aucun jeton requis)** : Dépôt → *Add file* →
  *Create new file* → nomme-le `.github/workflows/deploy.yml` → colle le contenu de
  `deploy/github-pages-deploy.yml` → *Commit*. Puis *Settings → Pages → Source : GitHub Actions*.
- **Via CLI** : crée un jeton avec `https://github.com/settings/tokens/new?scopes=repo,workflow`
  et pousse le fichier à son emplacement.

> Vérifié : un jeton `repo` seul est refusé sur **les deux** voies — `git push`
> (`refusing to allow a Personal Access Token to create or update workflow
> .github/workflows/deploy.yml without workflow scope`) **et** l'API Git
> (`POST /git/trees` avec une entrée `.github/workflows/…` → 404 masqué).
> C'est la protection prévue par GitHub, pas un bug du dépôt.

Le workflow duplique `index.html` en `404.html` : les liens profonds (/films, /tv/…)
fonctionnent, et `src/main.jsx` détecte automatiquement le sous-dossier `/repo/` des
sites de projet.

**Netlify / Vercel** — build `npm run build`, dossier public `dist`, SPA fallback `/* → /index.html` 200.

## 🙏 Crédits

Données et images : [The Movie Database](https://www.themoviedb.org/) (TMDB). Ce produit utilise l'API TMDB mais n'est ni approuvé ni certifié par TMDB.
Lecteur vidéo et chaînes TV en direct : [Fluxora](https://fluxora.sbs/).

## Profils & avatars Netflix

Le site demande un profil avant d'afficher quoi que ce soit (écran « Qui regarde ? »),
comme Netflix. Chaque profil possède sa propre bibliothèque : favoris, chaînes suivies,
reprise de lecture et langue VF/VO.

- **1190 avatars Netflix officiels** (124 séries : Stranger Things, Wednesday, Arcane,
  She-Ra, Cobra Kai, Dark, Bridgerton, La Casa de Papel…), récupérés depuis le catalogue
  communautaire `AVATAR|<uuid>|locale|region|seriesId`.
- Les visuels sont servis en local (`public/avatars/*.webp`, vignettes 160 px, 5,8 Mo au
  total) : le CDN Netflix ne les sert que via des chemins hachés non déductibles des uuid.
- La table (231 Ko) est chargée à la demande, jamais depuis le bundle principal.
- Régénérer le jeu : `python3 scripts/build-netflix-avatars.py`.
