/**
 * Rattachement des images publiées à une franchise, puis à une plateforme.
 *
 * FICHIER GÉNÉRÉ — ne pas éditer à la main : `node scripts/gen-franchises.mjs`
 * le reconstruit à partir du manifeste réellement publié (scripts/gen-franchises.mjs
 * contient la table franchise → index des fichiers).
 *
 * Deux conséquences à garder en tête :
 *  - `pers` ne contient QUE des noms de fichiers existant dans la galerie, donc
 *    aucune plateforme ne sera attribuée par un nom deviné ;
 *  - un nom absent d'ici retombe sur « À classer » dans le sélecteur, et se
 *    rattache à la main depuis /maj-galerie (l'écriture du manifeste gagne).
 */

/** Mêmes slugs que data/platforms.json, pour réutiliser logos et teintes. */
export const PLATEFORMES = {
  netflix: 'Netflix',
  'prime-video': 'Prime Video',
  disneyplus: 'Disney+',
  max: 'Max',
  'apple-tv': 'Apple TV+',
  paramount: 'Paramount+',
  crunchyroll: 'Crunchyroll',
  canalplus: 'Canal+',
  adn: 'ADN',
  m6plus: 'M6+',
};

export const FRANCHISES = [
  { nom: "Classiques Disney", plateforme: 'disneyplus',
    pers: ["aladdin", "alice", "anna", "ariel", "aurora", "baloo", "bambi", "baymax", "beast", "belle", "bernard", "billie", "bolt", "charming", "chip", "copper", "cruella", "daisy", "dale", "dewey", "donald", "elsa", "eric", "facilier", "fairygodmother", "fauma", "flora", "flower", "flynn", "frank", "gaston", "genie", "goofy", "gothel", "hades", "hercules", "hiro", "huey", "jack skellington", "jasmine", "jiminycricket", "jose", "judy", "lady", "launchpad", "lilo", "lily", "louie", "marie", "maui", "merryweather", "mickey", "mirabel", "moana", "mowgli", "mulan", "mushu", "nick wilde", "olaf", "oswald", "pascal", "pennyproud", "pinocchio", "pluto", "pooh", "pua", "pumbaa", "ralph", "raya", "repunzel", "robinhood", "sally", "scrooge", "sisu", "sparky", "stitch", "thumper", "tiana", "timon", "todd", "vanellope", "webby", "wendy", "young nala", "young simba", "yzma"] },
  { nom: "Death Note", plateforme: 'crunchyroll',
    pers: ["david", "l", "light yagami", "mello", "misa amane", "near", "ryuk"] },
  { nom: "Chainsaw Man", plateforme: 'crunchyroll',
    pers: ["aki hayakawa", "chainsaw man", "denji", "himeno", "kishibe", "kobeni higashiyama", "makima", "pochita", "power"] },
  { nom: "BoJack Horseman", plateforme: 'netflix',
    pers: ["bojack horseman", "diane nguyen", "mr peanutbutter", "princess carolyn", "todd chavez"] },
  { nom: "Bleach", plateforme: 'crunchyroll',
    pers: ["ichigo", "kon", "orihime", "rukia", "uryu", "yasutora"] },
  { nom: "Black Mirror", plateforme: 'netflix',
    pers: ["ashley too", "black mirror", "loading icon", "monkey", "pax", "the shattered grin", "waldo"] },
  { nom: "Inside Job", plateforme: 'netflix',
    pers: ["andrew glouberman", "connie the hormone monster", "duke", "jay bilzerian", "jessi glaser", "maury the hormone monster", "missy foreman greenwald", "nick", "pam"] },
  { nom: "Avatar : le dernier maître de l’air", plateforme: 'paramount',
    pers: ["aang", "appa", "azula", "iroh", "katara", "mai", "momo", "sokka", "toph", "ty lee", "yue", "zuko"] },
  { nom: "L’Attaque des Titans", plateforme: 'crunchyroll',
    pers: ["annie", "armin", "conny", "eren", "hange", "jean", "levi", "mikasa", "reiner", "sasha"] },
  { nom: "MCU", plateforme: 'disneyplus',
    pers: ["ant man", "baron zemo", "black panther", "black widow", "bucky", "captain carter", "falcon", "groot", "hawkeye", "hulk", "ikaris", "iron man", "kate bishop", "loki", "lord voldemort", "moon knight", "rocket", "sersi", "shang chi", "sharon", "thanos", "uatu", "vision", "wanda", "wasp"] },
  { nom: "Disney Junior", plateforme: 'disneyplus',
    pers: ["bingo", "catboy", "doc mcstuffins", "elena", "gecko", "jake", "kion", "lambie", "nancy", "owlette", "rolly", "vampirina"] },
  { nom: "Univers Mickey", plateforme: 'disneyplus',
    pers: ["chip", "daisy", "dale", "dewey", "donald", "goofy", "huey", "launchpad", "louie", "mickey", "pluto", "scrooge", "webby"] },
  { nom: "Star Wars", plateforme: 'disneyplus',
    pers: ["ahsoka", "ahsoka trooper", "bb", "bo katan", "boba", "c3po", "chewie", "chopper", "d", "ezra", "fennec", "fo stormtrooper", "grogu", "hunter", "jabba", "kylo", "mando", "maul", "nickjonas", "omega", "perry", "phineas", "porg", "r2d2", "raven", "rex", "sabine", "sharpay", "troy", "uma", "vader", "violetta", "yoda", "zed"] },
  { nom: "Les Simpson", plateforme: 'disneyplus',
    pers: ["alberto", "bart", "homer", "julius", "krusty", "lisa", "maggie", "marge", "ralph"] },
  { nom: "Pixar", plateforme: 'disneyplus',
    pers: ["anger", "arlo", "barley", "boo", "buzz", "carl", "dante", "dash", "disgust", "dory", "doug", "edna", "fear", "flik", "forky", "frozone", "giulia", "ian", "jakjak", "jessie", "joe", "joy", "lightning mcqueen", "luca", "mater", "meilin", "merida", "miguel", "mike", "mr incredible", "mrs incredible", "nemo", "randall", "remy", "russel", "sadness", "sully", "violet", "wall e", "woody"] },
  { nom: "Disneynature", plateforme: 'disneyplus',
    pers: ["dolphin", "elephant", "leopard cub", "monkey", "panda", "penguin", "shark"] },
  { nom: "Le Muppet Show", plateforme: 'disneyplus',
    pers: ["animal", "beaker", "fozziebear", "gonzo", "janice", "kermit", "misspiggy", "pepe", "scooter", "swedishchef"] },
  { nom: "Harry Potter", plateforme: 'max',
    pers: ["albus dumbledore", "bellatrix lestrange", "dobby", "enjin", "ginny weasley", "harry potter", "hermione granger", "luna lovegood", "neville longbottom", "professor mcgonagall", "ron weasley", "rubeus hagrid", "severus snape", "sirius black"] },
  { nom: "Frieren", plateforme: 'crunchyroll',
    pers: ["eisen", "enjin", "fern", "frieren", "heiter", "himmel", "riyo", "rudo", "stark", "zanka"] },
  { nom: "Fallout", plateforme: 'prime-video',
    pers: ["barb", "betty", "chet", "cooper", "cx404", "dane", "deathclaw", "hank", "legate", "ma june", "maximus", "moldaver", "mr house", "ncr ranger", "norm", "power armor", "reg", "snip snip", "steph", "thaddeus", "the ghoul", "vault boy", "victor", "wilzig", "woody", "xander"] },
  { nom: "Dragon Ball", plateforme: 'crunchyroll',
    pers: ["beast", "degesu", "dende mini", "goku mini", "kibito", "king gomah", "panzy", "supreme kai mini"] },
  { nom: "X-Men ’97", plateforme: 'disneyplus',
    pers: ["addison", "cyclops", "gambit", "jean", "jubilee", "magneto", "rogue", "storm", "wolverine", "xavier"] },
  { nom: "Disney Channel", plateforme: 'disneyplus',
    pers: ["ally", "bia", "candace", "carlos", "demi", "dipper", "doofenschmirtz", "evie", "ferb", "gabriella", "hannahmontana", "jay", "kccooper", "kimpossible", "lizzie", "luna", "mabel", "mal"] },
  { nom: "One Piece", plateforme: 'crunchyroll',
    pers: ["brook", "chopper", "eustass", "franky", "gaara", "jimbei", "kaido", "luffy", "nami", "perona", "robin", "sanji", "shanks", "trafalgar", "usopp", "yamato", "zoro"] },
  { nom: "Naruto", plateforme: 'crunchyroll',
    pers: ["bill dauterive", "hinata", "itachi", "jiraiya", "kakashi", "madara", "minato", "naruto", "pain", "sasuke"] },
  { nom: "King of the Hill", plateforme: 'disneyplus',
    pers: ["bobby hill", "boomhauer", "cotton hill", "dale gribble", "hank hill", "luanne platter", "megumi fushigoro", "peggy hill"] },
  { nom: "Jujutsu Kaisen", plateforme: 'crunchyroll',
    pers: ["amber", "nobara kugisaki", "ryomen sukuna", "satoru gojo", "yuji itadori"] },
  { nom: "Invincible", plateforme: 'prime-video',
    pers: ["atom eve", "black samson", "cecil stedman", "chrollo lucilfer", "debbie grayson", "invincible", "monster girl", "omni man", "rex splode", "robot"] },
  { nom: "Hunter x Hunter", plateforme: 'crunchyroll',
    pers: ["gon freecss", "hisoka", "illumi zoldyc", "killua zoldyck", "kurapika", "leorio"] },
  { nom: "Hell’s Paradise", plateforme: 'crunchyroll',
    pers: ["choubei", "fuchi", "gabimaru", "gantetsusai", "jikka", "ju fa", "mei", "nurugai", "sagiri", "shion", "shugen", "tao fa", "touma", "yamada", "yamada asaemon kiyomaru", "yui", "yuzuriha"] },
  { nom: "Hazbin Hotel", plateforme: 'prime-video',
    pers: ["adam", "alastor", "angel dust", "blitzo", "charlie morningstar", "husk", "lucifer morningstar", "lute", "sir pentious", "vaggie", "valentino", "velvette", "vox"] },
  { nom: "Stranger Things", plateforme: 'netflix',
    pers: ["billy hargrove", "carousel horse", "dustin henderson", "eleven", "erica sinclair", "jim hopper", "jonathan byers", "joyce byers", "lucas sinclair", "max mayfield", "mike wheeler", "nancy wheeler", "robin buckley", "steve harrington", "the demogorgon", "trucker hat", "will byers"] },
  { nom: "Squid Game", plateforme: 'netflix',
    pers: ["dalgona", "front man", "game tokens", "hwang inho", "hwang jun ho", "ji yeong", "kang no eul", "lee ji su", "manager", "myung gi", "piggy bank", "player", "seong gi hun", "thanos", "the salesman", "young hee"] },
  { nom: "Soul Eater", plateforme: 'crunchyroll',
    pers: ["black star", "blair", "crona", "death lord", "death the kid", "dr stein", "liz", "maka", "patty", "soul eater", "tsubaki"] },
  { nom: "Solo Leveling", plateforme: 'crunchyroll',
    pers: ["baek yoonho", "cha hae in", "choi jong in", "go gunhee", "igris", "sung jinwoo", "woo jinchul", "yoo jinho"] },
  { nom: "Peanuts", plateforme: 'apple-tv',
    pers: ["snoopy"] },
  { nom: "Rick et Morty", plateforme: 'max',
    pers: ["beth", "big mom", "evil morty", "jerry", "morty", "pickle rick", "rick", "summer"] },
  { nom: "The Boys", plateforme: 'prime-video',
    pers: ["a train", "annie", "ashley", "billy butcher", "black noir", "firecracker", "frenchie", "homelander", "hughie campbell", "kimiko", "mothers milk", "sister sage", "soldier boy", "the deep"] },
  { nom: "The Legend of Vox Machina", plateforme: 'prime-video',
    pers: ["beau", "caleb", "coco", "essek", "fjord", "jester", "molly", "nott", "olruggio", "qifrey", "richeh", "tetia", "yasha"] },
  { nom: "Voltron : le défenseur légendaire", plateforme: 'netflix',
    pers: ["haggar", "hunk", "keith", "lance", "pidge", "prince lotor", "princess allura", "shiro", "voltron"] },
  { nom: "Avatar (films)", plateforme: 'disneyplus',
    pers: ["neytiri"] },
];

/** minuscules, sans accents, sans ponctuation. */
export function normaliser(valeur) {
  return String(valeur ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’`]/g, '')
    .replace(/[_-]+/g, ' ')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Clé de comparaison : « Luffy 3 » et « luffy » désignent le même personnage. */
export function cle(valeur) {
  return normaliser(valeur).replace(/\s+\d+$/, '');
}

const INDEX = new Map();
for (const f of FRANCHISES) {
  for (const p of f.pers) {
    const k = cle(p);
    if (k && !INDEX.has(k)) INDEX.set(k, { franchise: f.nom, plateforme: f.plateforme });
  }
}

/**
 * Déduit franchise et plateforme d'après le nom d'une image.
 * @returns {{franchise: string, plateforme: string} | null} null = à classer.
 */
export function classifier(nom) {
  const k = cle(nom);
  if (!k) return null;
  if (INDEX.has(k)) return INDEX.get(k);
  const premier = k.split(' ')[0];
  if (premier.length > 2 && INDEX.has(premier)) return INDEX.get(premier);
  return null;
}

/** Classement d'une entrée : la main du propriétaire passe avant la déduction. */
export function ranger(item) {
  const devine = classifier(item?.name || item?.file || '');
  return {
    plateforme: item?.platform || devine?.plateforme || '',
    franchise: item?.franchise || devine?.franchise || '',
  };
}

/** Nom lisible d'une plateforme, que la valeur stockée soit un slug ou un nom. */
export function nomPlateforme(valeur) {
  if (!valeur) return '';
  if (PLATEFORMES[valeur]) return PLATEFORMES[valeur];
  const slug = Object.keys(PLATEFORMES).find((s) => PLATEFORMES[s].toLowerCase() === String(valeur).toLowerCase());
  return slug ? PLATEFORMES[slug] : String(valeur);
}

/** Statistiques de classement, pour l'admin (« 596 classées, 63 à classer »). */
export function couvrance(items) {
  const parPlateforme = new Map();
  let classes = 0;
  for (const it of items || []) {
    const { plateforme } = ranger(it);
    if (plateforme) {
      classes += 1;
      parPlateforme.set(plateforme, (parPlateforme.get(plateforme) || 0) + 1);
    }
  }
  return {
    total: (items || []).length,
    classes,
    aClasser: (items || []).length - classes,
    parPlateforme: [...parPlateforme.entries()].sort((a, b) => b[1] - a[1]),
  };
}
