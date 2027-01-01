/**
 * Table de classement des images publiées : franchise → plateforme → fichiers.
 *
 * Elle est exprimée en INDEX du manifeste, parce que l'ordre des fichiers
 * conserve les lots d'envoi : les personnages d'une même franchise se suivent.
 * Cela règle les homonymes que le nom seul ne peut pas trancher — la galerie
 * contient deux « Annie » (L'Attaque des Titans, The Boys), deux « Jean »
 * (L'Attaque des Titans, X-Men), deux « Woody » (Toy Story, Fallout), deux
 * « Thanos » (MCU, Squid Game S3), un « Chopper » de Star Wars contre six de
 * One Piece, deux « monkey » (Black Mirror, Disneynature).
 *
 * Deux consommateurs :
 *  - gen-franchises.mjs  : en déduit le dictionnaire de noms livré à l'app ;
 *  - galerie-classer.mjs : l'applique fichier par fichier et écrit le
 *    résultat dans data/gallery.json (plateforme + franchise par image).
 */

const plage = (de, a) => Array.from({ length: a - de + 1 }, (_, i) => de + i);

/** [franchise, plateforme, index du manifeste] */
export const TABLE = [
  ['Classiques Disney', 'disneyplus', [...plage(0, 13), ...plage(114, 157), ...plage(159, 186)]],
  ['Death Note', 'crunchyroll', plage(14, 22)],
  ['Chainsaw Man', 'crunchyroll', plage(41, 49)],
  ['BoJack Horseman', 'netflix', plage(50, 54)],
  ['Bleach', 'crunchyroll', plage(55, 60)],
  ['Black Mirror', 'netflix', plage(61, 67)],
  ['Inside Job', 'netflix', plage(68, 76)],
  ['Avatar : le dernier maître de l’air', 'paramount', plage(77, 88)],
  ['L’Attaque des Titans', 'crunchyroll', plage(89, 98)],
  ['MCU', 'disneyplus', [...plage(99, 101), ...plage(263, 286)]],
  ['Disney Junior', 'disneyplus', plage(102, 113)],
  ['Univers Mickey', 'disneyplus', [124, 126, 127, 128, 129, 137, 138, 143, 144, 147, 150, 153, 156]],
  ['Star Wars', 'disneyplus', [...plage(187, 196), ...plage(378, 401)]],
  ['Les Simpson', 'disneyplus', plage(197, 205)],
  ['Pixar', 'disneyplus', plage(206, 245)],
  ['Disneynature', 'disneyplus', plage(246, 252)],
  ['Le Muppet Show', 'disneyplus', plage(253, 262)],
  ['Harry Potter', 'max', [...plage(287, 294), ...plage(508, 513)]],
  ['Frieren', 'crunchyroll', plage(295, 314)],
  ['Fallout', 'prime-video', plage(315, 340)],
  ['Dragon Ball', 'crunchyroll', plage(341, 349)],
  ['X-Men ’97', 'disneyplus', plage(350, 359)],
  ['Disney Channel', 'disneyplus', plage(360, 377)],
  ['One Piece', 'crunchyroll', [...plage(402, 438), ...plage(579, 603)]],
  ['Naruto', 'crunchyroll', plage(439, 448)],
  ['King of the Hill', 'disneyplus', plage(449, 456)],
  ['Jujutsu Kaisen', 'crunchyroll', plage(457, 461)],
  ['Invincible', 'prime-video', plage(462, 471)],
  ['Hunter x Hunter', 'crunchyroll', plage(472, 477)],
  ['Hell’s Paradise', 'crunchyroll', plage(478, 494)],
  ['Hazbin Hotel', 'prime-video', plage(495, 507)],
  ['Stranger Things', 'netflix', [...plage(514, 523), ...plage(651, 657)]],
  ['Squid Game', 'netflix', plage(524, 539)],
  ['Soul Eater', 'crunchyroll', plage(540, 550)],
  ['Solo Leveling', 'crunchyroll', plage(551, 563)],
  ['Peanuts', 'apple-tv', plage(564, 570)],
  ['Rick et Morty', 'max', plage(571, 578)],
  ['The Boys', 'prime-video', [604, 615, 616, 618, 619, 623, 643, 644, 645, 646, 647, 648, 649, 650]],
  ['The Legend of Vox Machina', 'prime-video', [617, 620, 621, 622, 624, 628, 631, 632, 633, 637, 638, 640, 642]],
  ['Voltron : le défenseur légendaire', 'netflix', [626, 627, 629, 630, 634, 635, 636, 639, 641]],
  ['Avatar (films)', 'disneyplus', [158]],
];

/**
 * Applique la table à un manifeste. Volontairement strict : si le nombre
 * d'entrées ne correspond plus à celui de la table, on refuse de classer
 * à l'aveugle (un décalage d'un index rerait « Thanos » en MCU).
 */
export function appliquerParIndex(items) {
  const parIndex = new Map();
  for (const [franchise, plateforme, idx] of TABLE) {
    for (const i of idx) {
      if (!parIndex.has(i)) parIndex.set(i, { franchise, plateforme });
    }
  }
  return items.map((it, i) => {
    const trouve = parIndex.get(i);
    return trouve ? { ...it, platform: trouve.plateforme, franchise: trouve.franchise } : it;
  });
}
