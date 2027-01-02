/**
 * Navigation à la télécommande (TV, box, console).
 *
 * Ces appareils n'ont pas de souris : la télécommande envoie des flèches et
 * « OK ». Le navigateur ne sait pas, seul, passer d'une affiche à la suivante
 * dans une rangée. On fait donc une navigation spatiale : la touche choisit
 * l'élément focalisable le plus proche dans la direction demandée, et la page
 * fait défiler ce élément à l'écran.
 *
 * Le mode ne s'active que sans pointeur fin (TV, box, console, borne) ou sur
 * demande explicite avec `?tv=1` — un utilisateur au clavier+souris sur un grand
 * écran garde le comportement habituel.
 */
const SELECTEUR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([type="hidden"])',
  'select:not([disabled])',
  'textarea',
  '[tabindex]:not([tabindex="-1"])',
  'iframe',
].join(',');

const AXES = {
  ArrowRight: ['x', 1],
  ArrowLeft: ['x', -1],
  ArrowDown: ['y', 1],
  ArrowUp: ['y', -1],
};

const taille = (r) => r.width > 4 && r.height > 4;

/** Un élément déjà à l'écran prime toujours sur un élément hors champ : la
 *  pénalité vaut plus que n'importe quelle distance raisonnable. Mais rien
 *  n'est écarté d'office — le focus peut très bien être sorti du champ après
 *  un clic programmatique, et la télécommande doit quand même avancer. */
const horsEcran = (r) => {
  const dedans = r.bottom > -40 && r.top < window.innerHeight + 40
    && r.right > -40 && r.left < window.innerWidth + 40;
  return dedans ? 0 : 250000;
};

/**
 * Où part la recherche quand RIEN n'a le focus : allumer une box et appuyer sur
 * une flèche doit déjà faire quelque chose. On place l'origine sur le bord que
 * la touche donne comme « derrière » — ainsi une flèche vers le haut, alors que
 * le focus est perdu, attrape le contenu visible tout en bas plutôt que rien.
 */
function origineDeSecours(direction) {
  const v = { left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0 };
  if (direction === 'ArrowUp') { v.top = v.bottom = window.innerHeight; }
  if (direction === 'ArrowLeft') { v.left = v.right = window.innerWidth; }
  return v;
}

function trouverCible(direction, depuis) {
  const [axe, sens] = AXES[direction];
  // `depuis` peut être absent (focus sur <body>) : on navigue depuis un point vide.
  const reel = depuis && depuis.nodeType === 1 ? depuis : null;
  const d = reel ? reel.getBoundingClientRect() : origineDeSecours(direction);
  const cx = d.left + d.width / 2;
  const cy = d.top + d.height / 2;
  let meilleure = null;
  let scoreMini = Infinity;
  // Les boutons secondaires d'une même carte (« ajouter à ma liste ») ne sont pas
  // une destination à la télécommande : ils voleraient la place au contenu suivant.
  const groupe = reel && reel.closest ? reel.closest('[class$="-card"], .media-card, .resume-card') : null;

  for (const el of document.querySelectorAll(SELECTEUR)) {
    if (el === reel) continue;
    // Jamais un ancêtre (le conteneur défilant d'une rangée, par exemple) ni un
    // enfant : sur une télé, la flèche doit passer d'un contenu au suivant.
    if (reel && (el.contains(reel) || reel.contains(el))) continue;
    if (groupe && groupe.contains(el)) continue;
    const r = el.getBoundingClientRect();
    if (!taille(r)) continue;
    const ex = r.left + r.width / 2;
    const ey = r.top + r.height / 2;

    // Avance le long de l'axe demandé, écart perpendiculaire ensuite :
    // une carte un peu plus haute mais dans l'axe bat une carte très décalée.
    const avance = axe === 'x' ? (ex - cx) * sens : (ey - cy) * sens;
    if (avance <= 2) continue;
    const ecart = axe === 'x' ? Math.abs(ey - cy) : Math.abs(ex - cx);
    const limite = axe === 'x' ? Math.max(r.height, d.height, 120) : Math.max(r.width, d.width, 120);
    if (ecart > limite) continue;
    // On se déplace entre éléments de taille comparable : une pastille de 32 px
    // ne doit pas voler la place à l'affiche de 185 px qui est droit devant.
    const surface = Math.log(((r.width * r.height + 1) / (d.width * d.height + 1)) ** 2);
    const score = avance + ecart * 1.8 + Math.abs(surface) * 90 + horsEcran(r);
    if (score < scoreMini) { scoreMini = score; meilleure = el; }
  }
  return meilleure;
}

export function modeTvDemande(parUrl) {
  if (parUrl) {
    try { if (new URLSearchParams(window.location.search).get('tv') === '1') return true; } catch { /* hors navigateur */ }
  }
  const mm = typeof window.matchMedia === 'function' ? window.matchMedia : null;
  // Un pointeur « fine » = souris ou trackpad. Sinon : télécommande, manette,
  // doigt — la navigation spatiale est la seule qui marche.
  return !!mm && !mm('(pointer: fine)').matches;
}

export function installerNavigationTv() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return () => {};
  const racine = document.documentElement;
  let actif = modeTvDemande(true);
  if (actif) racine.classList.add('is-tv');

  const keydown = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const cible = e.target;
    const dansUnChamp = cible && (cible.tagName === 'INPUT' || cible.tagName === 'TEXTAREA' || cible.tagName === 'SELECT' || cible.isContentEditable);
    const direction = AXES[e.key];

    if (!direction) return;
    // Dans un champ de recherche, les flèches restent au texte.
    if (dansUnChamp && !(e.key === 'ArrowDown' || e.key === 'ArrowUp')) return;
    if (!actif) {
      // Une flèche sur une machine sans pointeur fin confirme le mode télé.
      if (!modeTvDemande(false)) return;
      actif = true;
      racine.classList.add('is-tv');
    }
    const depuis = document.activeElement;
    const suivante = trouverCible(e.key, depuis && depuis !== document.body && depuis !== racine ? depuis : null);
    if (!suivante) return;   // en bout de course : on laisse la page défiler
    e.preventDefault();
    try { suivante.focus({ preventScroll: true }); } catch { suivante.focus(); }
    suivante.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'auto' });
  };

  const clic = () => {
    // Une vraie souris reprend la main : on rend le mode télé inactif.
    if (window.matchMedia && window.matchMedia('(pointer: fine)').matches) {
      actif = false;
      racine.classList.remove('is-tv');
    }
  };

  window.addEventListener('keydown', keydown, true);
  window.addEventListener('pointerdown', clic, true);
  return () => {
    window.removeEventListener('keydown', keydown, true);
    window.removeEventListener('pointerdown', clic, true);
  };
}
