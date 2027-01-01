import { Link } from 'react-router-dom';
import { Play, Plus, Check, Star } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { img, imgSrcset, titleOf, typeOf, yearOf, ratingOf } from '../lib/tmdb';

export default function MediaCard({ item, type, rank = null, wide = false }) {
  const mediaType = type || typeOf(item);
  const id = item.id;
  const { isFavorite, toggleFavorite } = useLibrary();
  const fav = isFavorite(mediaType, id);
  const rating = ratingOf(item);
  const year = yearOf(item);
  const poster = img(item.poster_path || item.backdrop_path, wide ? 'w780' : 'w342');

  return (
    <div className={`media-card ${wide ? 'is-wide' : ''}`}>
      <Link to={`/title/${mediaType}/${id}`} className="card-link" aria-label={titleOf(item)}>
        <div className="card-image">
          {poster ? (
            <img
              src={poster}
              srcSet={imgSrcset(item.poster_path || item.backdrop_path, wide ? ['w342', 'w780'] : ['w185', 'w342'])}
              sizes={wide ? '(max-width: 700px) 92vw, 380px' : '(max-width: 640px) 44vw, (max-width: 1100px) 26vw, 170px'}
              alt={titleOf(item)}
              loading="lazy"
              decoding="async"
              width={wide ? 780 : 342}
              height={wide ? 439 : 513}
            />
          ) : (
            <div className="card-fallback">{titleOf(item)}</div>
          )}
          <div className="card-shade" />
          <span className="card-hd">HD</span>
          {rating && <span className="card-rating"><Star size={11} fill="currentColor" /> {rating}</span>}
          <span className="card-play" aria-hidden="true"><Play size={18} fill="currentColor" /></span>
        </div>
        {rank !== null && <span className="card-rank">{String(rank).padStart(2, '0')}</span>}
        <div className="card-meta">
          <span className="card-title">{titleOf(item)}</span>
          <span className="card-sub">{year}{item.media_type === 'tv' || mediaType === 'tv' ? ' · Série' : ''}</span>
        </div>
      </Link>
      <button
        className={`card-save ${fav ? 'is-saved' : ''}`}
        onClick={() => toggleFavorite(item, mediaType)}
        aria-label={fav ? 'Retirer de ma liste' : 'Ajouter à ma liste'}
        title={fav ? 'Retirer de ma liste' : 'Ajouter à ma liste'}
      >
        {fav ? <Check size={14} /> : <Plus size={14} />}
      </button>
    </div>
  );
}
