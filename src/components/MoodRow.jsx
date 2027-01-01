import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { img } from '../lib/tmdb';

/**
 * « Selon ton humeur » : quatre pastilles qui plongent dans le catalogue par
 * genre. Les identifiants sont ceux de la bibliothèque de métadonnées, donc le
 * lien fonctionne exactement comme les filtres de la page Films.
 *
 * Les vignettes sont prises dans les titres DÉJÀ chargés par l'accueil : la
 * rangée s'illustre sans coûter une requête de plus, et si le réseau manque il
 * ne reste que le dégradé — la pastille est utilisable dans les deux cas.
 */
const HUMEURS = [
  { titre: 'Frissons et suspense', slug: '53', note: 'Thriller · horreur', teinte: '#7b3cff', cibles: [53, 27, 9648] },
  { titre: 'Science-fiction', slug: '878', note: 'Futurs · space opera', teinte: '#2f7fd6', cibles: [878, 14, 12] },
  { titre: 'En famille', slug: '10751', note: 'Animation · jeune public', teinte: '#e8a13c', cibles: [10751, 16, 35] },
  { titre: 'Grande aventure', slug: '12', note: 'Épopées · action', teinte: '#c94f7c', cibles: [12, 28, 14] },
];

/**
 * Trois affiches pour une humeur, prises dans le vivier déjà chargé.
 * `dejaVus` est partagé entre les pastilles : sans lui, « Science-fiction »,
 * « En famille » et « Grande aventure » récupéraient les trois mêmes titres
 * (les genres secondaires se recoupent) et la rangée n'apprendrait plus rien.
 * Les correspondances avec le genre principal passent devant les secondes.
 */
function vignettesDe(pool, humeur, dejaVus) {
  const [primaire, ...secondaires] = humeur.cibles;
  const candidats = [];
  for (const it of pool) {
    if (!it || !it.poster_path || dejaVus.has(it.id)) continue;
    const genres = it.genre_ids || [];
    if (!genres.includes(primaire) && !secondaires.some((g) => genres.includes(g))) continue;
    candidats.push({ item: it, fort: genres.includes(primaire) ? 0 : 1 });
  }
  candidats.sort((a, b) => a.fort - b.fort);
  const out = candidats.slice(0, 3).map((c) => c.item);
  out.forEach((it) => dejaVus.add(it.id));
  return out;
}

export default function MoodRow({ pool = [] }) {
  const illustrations = useMemo(() => {
    const dejaVus = new Set();
    return Object.fromEntries(HUMEURS.map((h) => [h.slug, vignettesDe(pool, h, dejaVus)]));
  }, [pool]);

  return (
    <section className="yl-moods" aria-label="Selon ton humeur">
      <div className="rail-head">
        <h2 className="rail-title">Selon ton humeur</h2>
        <Link to="/films" className="text-link">Tout le catalogue <ArrowRight size={14} /></Link>
      </div>
      <ul className="yl-moods-grid">
        {HUMEURS.map((h) => {
          const pics = illustrations[h.slug] || [];
          return (
            <li key={h.slug}>
              <Link to={`/films?genre=${h.slug}`} className="yl-mood" style={{ '--yl-humeur': h.teinte }}>
                {pics.length > 0 && (
                  <span className="yl-mood-pics" aria-hidden="true">
                    {pics.map((p, i) => (
                      <img
                        key={p.id}
                        className={`yl-mood-pic yl-mood-pic-${i + 1}`}
                        src={img(p.poster_path, 'w154')}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        width="68"
                        height="102"
                      />
                    ))}
                  </span>
                )}
                <span className="yl-mood-name">{h.titre}</span>
                <span className="yl-mood-note">{h.note}</span>
                <ArrowRight size={18} className="yl-mood-arrow" />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
