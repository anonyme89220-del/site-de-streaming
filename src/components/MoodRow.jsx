import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

/**
 * « Selon ton humeur » : quatre grosses pastilles qui plongent dans le catalogue
 * par genre. Les identifiants sont ceux de la bibliothèque de métadonnées, donc
 * le lien fonctionne exactement comme les filtres de la page Films.
 */
const HUMEURS = [
  { titre: 'Frissons et suspense', slug: '53', note: 'Thriller · horreur', teinte: '#7b3cff' },
  { titre: 'Science-fiction', slug: '878', note: 'Futurs · space opera', teinte: '#2f7fd6' },
  { titre: 'En famille', slug: '10751', note: 'Animation · jeune public', teinte: '#e8a13c' },
  { titre: 'Grande aventure', slug: '12', note: 'Épopées · action', teinte: '#c94f7c' },
];

export default function MoodRow() {
  return (
    <section className="yl-moods" aria-label="Selon ton humeur">
      <div className="rail-head">
        <h2 className="rail-title">Selon ton humeur</h2>
        <Link to="/films" className="text-link">Tout le catalogue <ArrowRight size={14} /></Link>
      </div>
      <ul className="yl-moods-grid">
        {HUMEURS.map((h) => (
          <li key={h.slug}>
            <Link
              to={`/films?genre=${h.slug}`}
              className="yl-mood"
              style={{ '--yl-humeur': h.teinte }}
            >
              <span className="yl-mood-name">{h.titre}</span>
              <span className="yl-mood-note">{h.note}</span>
              <ArrowRight size={18} className="yl-mood-arrow" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
