import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Play, Info, Volume2, VolumeX, Star, ChevronDown } from 'lucide-react';
import { img, backdrop, titleOf, yearOf, ratingOf, runtimeOf, genreNames } from '../lib/tmdb';

const FADE_MS = 9000;

export default function Hero({ slides = [], genres = [] }) {
  const [index, setIndex] = useState(0);
  const [muted, setMuted] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    if (slides.length < 2) return undefined;
    const t = setInterval(() => setIndex((i) => (i + 1) % slides.length), FADE_MS);
    return () => clearInterval(t);
  }, [slides.length]);

  const slide = useMemo(() => slides[index] || slides[0], [slides, index]);

  if (!slide) {
    return (
      <section className="hero is-empty">
        <div className="hero-loading"><span className="spinner" /></div>
      </section>
    );
  }

  const type = slide.media_type === 'tv' ? 'tv' : 'movie';
  const title = titleOf(slide);
  const bg = backdrop(slide.backdrop_path, 'w1920');
  const poster = img(slide.poster_path, 'w342');
  const rating = ratingOf(slide);
  const year = yearOf(slide);
  const runtime = runtimeOf(slide.runtime);
  const tags = genreNames((slide.genre_ids || []).slice(0, 3), genres[type === 'tv' ? 'tv' : 'movie']);
  const overview = (slide.overview || '').trim();

  return (
    <section className="hero" key={slide.id}>
      <div className="hero-media">
        {bg && <img className="hero-bg" src={bg} alt="" aria-hidden="true" />}
        <div className="hero-scrim" />
        <div className="hero-vignette" />
      </div>

      <div className="hero-content">
        <div className="hero-copy">
          <span className="hero-eyebrow">
            <span className="eyebrow-line" aria-hidden="true" />
            {type === 'tv' ? 'Série à la une' : 'Film à la une'} · #{index + 1}
          </span>
          <h1 className="hero-title">{title}</h1>
          <div className="hero-facts">
            {rating && <span className="fact rating"><Star size={13} fill="currentColor" />{rating}</span>}
            {year && <span className="fact">{year}</span>}
            {runtime && <span className="fact">{runtime}</span>}
            <span className="badge-vf">{type === 'tv' ? 'VF & VOSTFR' : 'VF & VO'}</span>
            {tags.map((tag) => <span key={tag} className="fact chip">{tag}</span>)}
          </div>
          {overview && <p className="hero-overview">{overview}</p>}
          <div className="hero-actions">
            <button className="btn btn-primary" onClick={() => navigate(`/watch/${type}/${slide.id}`)}>
              <Play size={17} fill="currentColor" /> Regarder
            </button>
            <button className="btn btn-ghost" onClick={() => navigate(`/title/${type}/${slide.id}`)}>
              <Info size={17} /> Plus d’infos
            </button>
            <button className="btn btn-icon" onClick={() => setMuted((m) => !m)} aria-label={muted ? 'Activer le son' : 'Couper le son'}>
              {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </button>
          </div>
        </div>
        {poster && (
          <Link to={`/title/${type}/${slide.id}`} className="hero-poster" aria-label={`Voir ${title}`}>
            <img src={poster} alt={title} />
            <span className="hero-poster-glow" aria-hidden="true" />
          </Link>
        )}
      </div>

      {slides.length > 1 && (
        <div className="hero-dots" role="tablist" aria-label="Contenus à la une">
          {slides.map((s, i) => (
            <button
              key={s.id}
              role="tab"
              aria-selected={i === index}
              className={`hero-dot ${i === index ? 'is-active' : ''}`}
              onClick={() => setIndex(i)}
              title={titleOf(s)}
            />
          ))}
        </div>
      )}

      <a href="#rows" className="hero-scroll" aria-label="Défiler">
        <ChevronDown size={18} />
      </a>
    </section>
  );
}
