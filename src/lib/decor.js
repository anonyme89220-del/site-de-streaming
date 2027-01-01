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
