/**
 * Guirlande de fêtes le long du haut de l'écran.
 *
 * Trois couches d'ampoules identiques mais décalées et de couleurs distinctes :
 * chaque couche scintille à son rythme, ce qui donne un clignotement irrégulier
 * sans animer 40 éléments séparés. L'unité est une image vectorielle répétée en
 * x, donc la guirlande garde la même taille d'ampoule du téléphone au 27 pouces.
 */
const UNITE = 46;

const ampoule = (couleur) => `url("data:image/svg+xml,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="46" height="26" viewBox="0 0 46 26">
  <path d="M0 3 H46" stroke="rgba(255,255,255,.16)" stroke-width="1.4" fill="none"/>
  <path d="M23 3 v4" stroke="rgba(255,255,255,.30)" stroke-width="1.6"/>
  <circle cx="23" cy="13.5" r="6.2" fill="${couleur}" opacity=".92"/>
  <circle cx="21" cy="11.6" r="2" fill="#fff" opacity=".55"/>
  <circle cx="23" cy="13.5" r="11" fill="${couleur}" opacity=".16"/>
</svg>`)}")`;

const COULEURS = [
  { teinte: '#e8c184', retard: '0s' },      // or ORION
  { teinte: '#a970ff', retard: '-1.1s' },   // violet YStreamZ
  { teinte: '#5ac8fa', retard: '-2.3s' },   // bleu froid
];

export default function StringLights({ niveau = 2 }) {
  const rangees = niveau >= 2 ? COULEURS : COULEURS.slice(0, 1);
  return (
    <div className="yl-lights" aria-hidden="true">
      {rangees.map((c) => (
        <span
          key={c.teinte}
          className="yl-lights-row"
          style={{
            backgroundImage: ampoule(c.teinte),
            backgroundSize: `${UNITE}px 26px`,
            animationDelay: c.retard,
          }}
        />
      ))}
    </div>
  );
}
