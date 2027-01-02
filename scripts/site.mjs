/* D'où vient le site, pour les scripts de contrôle et de publication.

   Le compte GitHub était recopié à onze endroits dans neuf fichiers : le jour
   d'un renommage de compte (ou d'un changement de nom de dépôt), chacun
   silencieusement faux. Tout part donc d'ici, dans cet ordre :

     1. ORION_SITE / ORION_OWNER / ORION_REPO explicites (pour tester ailleurs) ;
     2. l'URL du dépôt distant « origin » ;
     3. le repli historique.

   Usage : import { OWNER, REPO, SITE_URL, siteUrl } from './site.mjs';        */
import { execFileSync } from 'node:child_process';

const depuisRemote = () => {
  try {
    const url = execFileSync('git', ['remote', 'get-url', 'origin'], { encoding: 'utf8' }).trim();
    const m = url.match(/github\.com[:/]([^/]+)\/([^/.]+)/);
    return m ? { owner: m[1], repo: m[2] } : null;
  } catch {
    return null;                    // hors dépôt git
  }
};

const distant = depuisRemote() || {};

export const OWNER = process.env.ORION_OWNER || distant.owner || 'anonyme89220-del';
export const REPO = process.env.ORION_REPO || distant.repo || 'site-de-streaming';
export const PAGES_HOST = `${OWNER}.github.io`;
/** Adresse publique du site, avec l'adresse racine de Pages (sous-dossier inclus). */
export const SITE_URL = process.env.ORION_SITE || `https://${PAGES_HOST}/${REPO}/`;

/** Un argument de ligne de commande passé tel quel, sinon l'adresse du site. */
export const siteUrl = (arg) => (arg ? `${arg.replace(/\/+$/, '')}/` : SITE_URL);
