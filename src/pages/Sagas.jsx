import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Layers, Loader2, Play, Star } from 'lucide-react';
import { SAGAS } from '../config';
import { tmdb, img, titleOf, yearOf, ratingOf } from '../lib/tmdb';
import { useLibrary } from '../context/LibraryContext';

// Fenêtre de sortie d'une saga : certains épisodes n'ont pas encore de date
// (film annoncé), donc premier/dernier ne suffisent pas — on prend la première
// et la dernière date réellement connues, sinon la pastille affichait « –2021 ».
const spanOf = (parts) => {
  const years = (parts || []).map((x) => x?.release_date?.slice(0, 4)).filter(Boolean);
  if (!years.length) return '';
  return years[0] === years[years.length - 1] ? years[0] : `${years[0]}–${years[years.length - 1]}`;
};

export default function Sagas() {
  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(null);
  const { lang } = useLibrary();

  useEffect(() => {
    let alive = true;
    Promise.all(
      SAGAS.map((s) =>
        tmdb(`/collection/${s.id}`).catch(() => null)
      )
    ).then((list) => {
      if (!alive) return;
      setCollections(
        list
          .map((c, i) => (c && c.parts?.length ? { ...c, label: SAGAS[i].label, accent: SAGAS[i].accent, order: SAGAS[i].id } : null))
          .filter(Boolean)
          .sort((a, b) => b.parts.length - a.parts.length)
      );
      setLoading(false);
    });
    return () => { alive = false; };
  }, []);

  const sorted = useMemo(
    () => collections.map((c) => ({ ...c, parts: [...(c.parts || [])].sort((a, b) => (a.release_date || '').localeCompare(b.release_date || '')) })),
    [collections]
  );

  const hero = sorted[0];
  // TMDB garde le titre provisoire de l'épisode à venir (« Untitled James Bond ») :
  // titleOf renvoie alors « Titre inédit », qu'on n'affiche pas dans le bouton.
  const firstTitle = hero ? titleOf(hero.parts[0]) : '';
  const startLabel = !firstTitle || firstTitle === 'Titre inédit' ? 'Commencer la saga' : `Commencer par ${firstTitle}`;

  return (
    <div className="page sagas-page">
      <div className="page-head">
        <div>
          <span className="section-eyebrow"><Layers size={12} /> {sorted.length} collections</span>
          <h1 className="page-title">Sagas & universes</h1>
          <p className="page-count">Les franchises à enchaîner, dans l’ordre de sortie. Enchaînement automatique des épisodes.</p>
        </div>
      </div>

      {loading && <div className="catalog-loading"><Loader2 size={18} className="spin" /> Ouverture des sagas…</div>}

      {!loading && hero && (
        <section className="saga-hero" style={{ '--saga-accent': hero.backdrop_path ? undefined : hero.accent }}>
          {img(hero.backdrop_path || hero.poster_path, 'w1280') && (
            <img className="saga-hero-bg" src={img(hero.backdrop_path || hero.poster_path, 'w1280')} alt="" />
          )}
          <div className="saga-hero-scrim" />
          <div className="saga-hero-content">
            <span className="section-eyebrow">Saga mise en avant</span>
            <h2>{hero.name}</h2>
            <p>{hero.overview || `${hero.parts.length} films à enchaîner.`}</p>
            <div className="hero-facts">
              <span className="fact"><Layers size={13} /> {hero.parts.length} films</span>
              {spanOf(hero.parts) && <span className="fact">{spanOf(hero.parts)}</span>}
              {hero.parts.some((p) => p.vote_average) && (
                <span className="fact rating"><Star size={13} fill="currentColor" />
                  {(hero.parts.reduce((s, p) => s + (p.vote_average || 0), 0) / hero.parts.filter((p) => p.vote_average).length).toFixed(1).replace('.', ',')}
                </span>
              )}
            </div>
            <div className="saga-hero-actions">
              <Link className="btn btn-primary" to={`/watch/movie/${hero.parts[0].id}`}>
                <Play size={16} fill="currentColor" /> <span className="btn-label">{startLabel}</span>
              </Link>
              <span className="badge-vf">{lang.toUpperCase()}</span>
            </div>
          </div>
        </section>
      )}

      <div className="saga-grid">
        {sorted.map((saga) => (
          <article key={saga.id} className="saga-card" style={{ '--accent': saga.accent }}>
            <header className="saga-card-head" onClick={() => setOpen(open === saga.id ? null : saga.id)}>
              <div className="saga-strip">
                {saga.parts.slice(0, 5).map((p, i) => (
                  <span key={p.id} style={{ backgroundImage: img(p.poster_path, 'w154') ? `url(${img(p.poster_path, 'w154')})` : undefined, filter: `saturate(${1 + i * 0.05})` }} />
                ))}
              </div>
              <div className="saga-head-text">
                <h3>{saga.name}</h3>
                <span>{saga.parts.length} films{spanOf(saga.parts) ? ` · ${spanOf(saga.parts)}` : ''}</span>
              </div>
              <button className="icon-btn" aria-expanded={open === saga.id} aria-label="Déplier la saga">
                {open === saga.id ? '−' : '+'}
              </button>
            </header>
            <div className={`saga-body ${open === saga.id ? 'is-open' : ''}`}>
              {saga.parts.map((p, i) => (
                <div key={p.id} className="saga-film">
                  <Link to={`/title/movie/${p.id}`} className="saga-film-main">
                    <span className="saga-index">{String(i + 1).padStart(2, '0')}</span>
                    <span className="saga-poster">
                      {img(p.poster_path, 'w154') ? <img src={img(p.poster_path, 'w154')} alt="" loading="lazy" /> : <em>{titleOf(p)}</em>}
                    </span>
                    <span className="saga-film-text">
                      <strong>{titleOf(p)}</strong>
                      <span>{yearOf(p)}{ratingOf(p) ? ` · ★ ${ratingOf(p)}` : ''}</span>
                    </span>
                  </Link>
                  <Link to={`/watch/movie/${p.id}`} className="saga-play" aria-label={`Regarder ${titleOf(p)}`}>
                    <Play size={13} fill="currentColor" />
                  </Link>
                </div>
              ))}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
