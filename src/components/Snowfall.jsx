/**
 * Neige ténue sur toute la page.
 *
 * Les flocons sont calculés UNE FOIS au chargement du module (générateur
 * pseudo-aléatoire à graine fixe) : un rendu React qui remettrait des positions
 * aléatoires à chaque tour ferait sauter l'animation et rendrait les captures
 * d'écran non reproductibles.
 */
const FLOCONS = 30;      // niveau 2
const FLOCONS_REDUIT = 10; // niveau 1 : machine modeste

function graine(n) {
  let s = n * 1103515245 + 12345;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

const hasard = graine(7);
const FLOCS = Array.from({ length: FLOCONS }, () => {
  const taille = 2 + Math.round(hasard() * 4);
  return {
    // 1 % → 92 % : la dérive latérale (±4,5 vw) reste dans l'écran, sinon la
    // couche décorative déclenche les contrôles de débordement.
    left: 1 + Math.round(hasard() * 910) / 10,
    taille,
    opacite: 0.25 + Math.round(hasard() * 55) / 100,
    duree: 16 + Math.round(hasard() * 22),
    retard: -Math.round(hasard() * 40),
    derive: (Math.round((hasard() - 0.5) * 90) / 10),
    flou: taille > 4 ? 0.6 : 0,
  };
});

export default function Snowfall({ niveau = 2 }) {
  // Graine fixe : découper la liste garde des positions stables, donc les
  // captures d'écran restent comparables d'une exécution à l'autre.
  const flocons = niveau >= 2 ? FLOCS : FLOCS.slice(0, FLOCONS_REDUIT);
  return (
    <div className="yl-snow" aria-hidden="true">
      {flocons.map((f, i) => (
        <span
          key={i}
          className="yl-flake"
          style={{
            left: `${f.left}%`,
            width: `${f.taille}px`,
            height: `${f.taille}px`,
            opacity: f.opacite,
            filter: f.flou ? `blur(${f.flou}px)` : undefined,
            animationDuration: `${f.duree}s`,
            animationDelay: `${f.retard}s`,
            '--derive': `${f.derive}vw`,
          }}
        />
      ))}
    </div>
  );
}
