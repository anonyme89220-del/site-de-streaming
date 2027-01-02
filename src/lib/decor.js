/**
 * Niveau de décor autorisé (guirlande, neige) selon la machine et la liaison.
 *
 *   0 : rien. Liaison qui demande des économies, ou réseau très lent.
 *   1 : décor réduit. Appareil modeste (2 Go de mémoire, 2 cœurs) : une rangée
 *       d'ampules et quelques flocons, l'ambiance reste mais elle ne coûte plus
 *       des images par seconde au catalogue.
 *   2 : décor complet.
 */
export function niveauDecor() {
  const n = typeof navigator !== 'undefined' ? navigator : {};
  const lien = n.connection || {};
  if (lien.saveData) return 0;
  if (lien.effectiveType === '2g' || lien.effectiveType === 'slow-2g') return 0;
  const modeste = (n.deviceMemory || 8) <= 2 || (n.hardwareConcurrency || 8) <= 2;
  return modeste ? 1 : 2;
}

/** Bitrate sous lequel une image de 1280 px met plus de temps à arriver qu'à
 *  se voir : un téléviseur en Wi-Fi saturé ou un partage de connexion. */
const DEBIT_ETRIQUE = 2.5;

/**
 * La liaison mérite-t-elle qu'on allège les images ? `saveData` est la demande
 * explicite de l'utilisateur. `effectiveType` est la classe donnée par le
 * navigateur, `downlink` sa mesure du débit réel en Mbit/s : un écran de télé
 * derrière un Wi-Fi encombré se dit « 4g » tout en tenant 1,6 Mbit/s — c'est la
 * mesure, pas la classe, qui dit ce qu'on peut lui envoyer.
 */
export function liaisonLente() {
  const lien = (typeof navigator !== 'undefined' && navigator.connection) || {};
  if (lien.saveData) return true;
  if (['slow-2g', '2g', '3g'].includes(lien.effectiveType)) return true;
  return typeof lien.downlink === 'number' && lien.downlink > 0 && lien.downlink < DEBIT_ETRIQUE;
}
