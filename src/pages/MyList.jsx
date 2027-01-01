import { Link } from 'react-router-dom';
import { Bookmark, Play, Trash2, Clock } from 'lucide-react';
import MediaCard from '../components/MediaCard';
import { useLibrary } from '../context/LibraryContext';
import { img, titleOf } from '../lib/tmdb';

export default function MyList() {
  const { favorites, progress, removeProgress } = useLibrary();

  return (
    <div className="page list-page">
      <div className="page-head">
        <div>
          <span className="section-eyebrow"><Bookmark size={12} /> Bibliothèque</span>
          <h1 className="page-title">Ma liste</h1>
          <p className="page-count">{favorites.length} titre{favorites.length > 1 ? 's' : ''} enregistré{favorites.length > 1 ? 's' : ''} · tout est stocké sur cet appareil.</p>
        </div>
        <Link className="btn btn-ghost" to="/films">Explorer le catalogue</Link>
      </div>

      {progress.length > 0 && (
        <section className="row-section">
          <div className="row-head">
            <h2 className="section-title"><Clock size={15} /> Reprendre la lecture</h2>
          </div>
          <div className="continue-grid">
            {progress.map((p) => (
              <div key={`${p.type}-${p.id}-${p.season}-${p.episode}`} className="continue-card">
                <Link to={`/watch/${p.type}/${p.id}${p.type === 'tv' ? `?season=${p.season}&episode=${p.episode}` : ''}`} className="continue-img">
                  {img(p.poster_path, 'w342') ? <img src={img(p.poster_path, 'w342')} alt="" /> : <span className="card-fallback">{p.title}</span>}
                  <span className="continue-play"><Play size={17} fill="currentColor" /></span>
                </Link>
                <div className="continue-body">
                  <strong>{p.title}</strong>
                  <span>{p.type === 'tv' ? `S${p.season} · E${p.episode}${p.episodeTitle ? ` — ${p.episodeTitle}` : ''}` : 'Film'}{p.savedAt ? '' : ''}</span>
                  <div className="continue-actions">
                    <Link to={`/title/${p.type}/${p.id}`} className="text-link">Fiche</Link>
                    <button onClick={() => removeProgress(p.type, p.id)} aria-label="Retirer"><Trash2 size={14} /></button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {favorites.length === 0 ? (
        <div className="empty-state">
          <Bookmark size={22} />
          <h2>Votre liste est vide</h2>
          <p>Ajoutez des films et des séries depuis les cartes du catalogue pour les retrouver ici.</p>
          <div className="empty-links">
            <Link className="btn btn-primary" to="/films"><Play size={15} /> Films</Link>
            <Link className="btn btn-ghost" to="/tv">TV en direct</Link>
          </div>
        </div>
      ) : (
        <section className="row-section">
          <div className="row-head"><h2 className="section-title">Favoris</h2></div>
          <div className="poster-grid">
            {favorites.map((f, i) => (
              <MediaCard key={`${f.type}-${f.id}-${i}`} item={{ id: f.id, title: titleOf(f), name: f.title, poster_path: f.poster_path, vote_average: f.vote_average, release_date: f.release_date, media_type: f.type }} type={f.type} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
