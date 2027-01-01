import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dices, Sparkles } from 'lucide-react';

/**
 * Bandeau « En panne d'inspiration ? ».
 *
 * Le tirage se fait dans la liste déjà chargée par la page d'accueil : aucun
 * appel réseau de plus, et le bouton répond même si le catalogue distant toussote.
 * Quatre raccourcis d'ambiance complètent le bandeau, dans l'esprit du site de
 * référence mais avec des étiquettes maison.
 */
const RACCOURCIS = [
  { label: 'Sans prise de tête', to: '/films?genre=35' },
  { label: 'Pour pleurer', to: '/films?genre=18' },
  { label: 'Malaise total', to: '/films?genre=27' },
  { label: 'Valeur sûre', to: '/films?sort=note' },
];

export default function SurpriseBand({ pool = [] }) {
  const navigate = useNavigate();
  const [dernier, setDernier] = useState(null);

  const tirer = useCallback(() => {
    const candidats = pool.filter((p) => p?.id && (p.media_type || p.type));
    if (!candidats.length) return;
    // On évite de retomber sur le même titre deux fois de suite.
    let choix = candidats[Math.floor(Math.random() * candidats.length)];
    if (candidats.length > 1 && dernier && choix.id === dernier.id) {
      choix = candidats[Math.floor(Math.random() * candidats.length)];
      while (choix.id === dernier.id) choix = candidats[Math.floor(Math.random() * candidats.length)];
    }
    setDernier(choix);
    navigate(`/title/${choix.media_type || choix.type}/${choix.id}`);
  }, [pool, dernier, navigate]);

  return (
    <section className="yl-surprise" aria-label="En panne d’inspiration">
      <div className="yl-surprise-texte">
        <h2 className="yl-surprise-titre">En panne d&rsquo;inspiration&nbsp;?</h2>
        <p className="yl-surprise-note">
          {dernier
            ? `Dernier tirage : ${dernier.title || derniereNom(dernier)}`
            : 'On tire un titre au hasard dans ce qui marche en ce moment.'}
        </p>
      </div>
      <button type="button" className="btn btn-primary yl-surprise-btn" onClick={tirer} disabled={!pool.length}>
        <Dices size={17} /> Surprends-moi
      </button>
      <div className="yl-surprise-chips">
        {RACCOURCIS.map((r) => (
          <button key={r.label} type="button" className="yl-chip" onClick={() => navigate(r.to)}>
            <Sparkles size={12} /> {r.label}
          </button>
        ))}
      </div>
    </section>
  );
}

/** Le nom d'un titre change de champ selon la source (film, série, chaîne). */
function derniereNom(item) {
  return item.name || item.original_title || item.title || 'un titre';
}
