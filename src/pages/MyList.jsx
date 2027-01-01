import { Link } from 'react-router-dom';
import { Bookmark, Play, Clock } from 'lucide-react';
import MediaCard from '../components/MediaCard';
import ResumeCard, { cleEntree } from '../components/ResumeCard';
import { useLibrary } from '../context/LibraryContext';
import { titleOf } from '../lib/tmdb';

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
          <div className="resume-grid">
            {progress.map((p) => (
              <ResumeCard key={cleEntree(p)} entry={p} onRetirer={(e) => removeProgress(e.type, e.id)} />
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
