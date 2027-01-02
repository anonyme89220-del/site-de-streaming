# Passer le site à l'adresse `orion-stream-tv`

**Nouvelle adresse visée :** `https://orion-stream-tv.github.io/site-de-streaming/`
**Adresse actuelle :** `https://anonyme89220-del.github.io/site-de-streaming/`

`orion-stream-tv` est un **nom de compte GitHub** (pas un domaine : il n'y a pas de `.com`
à la fin). Il a été vérifié comme libre : `GET /users/orion-stream-tv` → 404 et la page
`github.com/orion-stream-tv` → 404. Si vous vouliez plutôt un nom de domaine acheté
(`orion-stream.tv` par exemple), ce n'est pas la même opération — dites-le.

---

## 1. Renommer le compte (à faire par vous, 2 minutes)

Moi, je ne peux pas : GitHub exige le mot de passe du compte et la validation en deux
étapes. Le jeton d'accès donné pour le déploiement n'a pas ce droit.

1. Ouvrir <https://github.com/settings/admin> (ou : avatar → **Settings** → colonne de
   gauche **Account**).
2. section **Change username** → **Change username**.
3. Saisir `orion-stream-tv`, confirmer par le bouton, entrer mot de passe / code 2FA.

Conséquences automatiques côté GitHub :

- Toutes les URL de l'ancien compte renvoient une **redirection 301** vers la nouvelle.
  Votre site reste donc accessible pendant le renommage, et les liens déjà partagés
  continuent de fonctionner.
- Le dépôt garde son nom : il devient `orion-stream-tv/site-de-streaming`.
- Les URL « plates » de type `github.com/<ancien>/<dépôt>` fonctionnent toujours après
  le renommage.
- **Piège à connaître :** si quelqu'un crée un compte avec l'ancien nom
  (`anonyme89220-del`) après le renommage, les redirections vers ce nom s'arrêtent et
  pointent sur *son* contenu. Un nom gratuit attire les squatteurs. Renommer le compte
  veut aussi dire : ne plus jamais laisser l'ancien nom libre si vous y tenez.

## 2. Renommer aussi le dépôt (facultatif, mais plus propre)

`site-de-streaming` convient très bien. Pour coller au nom choisi :

- ouvrir le dépôt → **Settings** → **Repository name** → `orion-stream-tv` (ou ce que vous
  voulez) → **Rename**. GitHub redirige aussi l'ancien chemin du dépôt.
- avec un dépôt renommé, l'adresse devient `https://orion-stream-tv.github.io/<nouveau-nom>/`.

## 3. Prévenir le site (à faire après le renommage)

Le site a été modifié pour ne plus avoir le nom écrit dedans : sur une adresse
`*.github.io`, il lit le compte et le dépôt **dans l'URL du navigateur**. La page
`/maj-galerie` publiera donc sur le bon compte sans rien reconfigurer.

Il reste juste à dire à git le nouveau nom du dépôt distant, puis à publier :

```bash
cd orion-stream
git remote set-url origin https://github.com/orion-stream-tv/site-de-streaming.git
git push origin main
GITHUB_TOKEN=collez_le_jeton_ici bash scripts/deploy-pages.sh site-de-streaming gh-pages
node scripts/verify-live.mjs https://orion-stream-tv.github.io/site-de-streaming/
npm run test:domaine orion-stream-tv.github.io/site-de-streaming
```

Le dépôt distant étant lu automatiquement (`scripts/site.mjs`), le paquet du site est
recalculé avec la bonne adresse dès le build. `npm run check` passe tout seul une fois le
`remote` changé.

## 4. Ce que GitHub Pages ne fait pas

- Il n'existe **aucune redirection** entre deux noms de comptes pour les fichiers servis
  par Pages *après* que l'ancien nom a été repris par quelqu'un d'autre : d'où le piège du
  point 1.
- Si plus tard vous achetez un vrai domaine (`orion-stream.tv`, `orion-stream-tv.com`…) :
  réglez d'abord le DNS (A `185.199.108.153`, `.109.153`, `.110.153`, `.111.153`),
  vérifiez avec `npm run test:domaine domaine.tld`, **puis** déclarez-le au déploiement :

  ```bash
  bash scripts/deploy-pages.sh site-de-streaming gh-pages --cname domaine.tld --je-confirme-le-domaine
  ```

  Sans le DNS en place, le script refuse : c'est exactement ce qui a cassé le site un
  moment (un `CNAME` posé avant le DNS envoie tout le site en 301 vers une adresse morte).
