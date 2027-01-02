import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Play, Info, ChevronLeft, ChevronRight, Star } from 'lucide-react';
import { img, backdrop, titleOf, yearOf, ratingOf, runtimeOf, genreNames } from '../lib/tmdb';
import { liaisonLente } from '../lib/decor';

/* L'image de fond EST le plus grand élément de la page : sur une liaison
   encombrée, c'est elle qui décide du temps d'affichage. Sur un réseau normal on
   laisse le navigateur choisir entre 1280 et 1920 px ; sur une liaison lente ou
   en mode économie de données, on ne propose même pas le grand : un écran de
   télé à 3 Mbit/s télécharge 780 px en un tiers du temps, et à trois mètres la
   différence ne se voit pas. */
const FONDS_NORMAL = ['w1280', 'w1920'];
const FONDS_ECONOMIE = ['w780'];

const DURATION = 8500;

export default function Hero({ slides = [], genres = [] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const touch = useRef(null);
  const navigate = useNavigate();

  const count = slides.length;

  const go = useCallback((dir) => {
    setIndex((i) => (count ? (i + dir + count) % count : 0));
    setProgress(0);
  }, [count]);

  useEffect(() => {
    if (count < 2 || paused) return undefined;
    const step = 80;
    const t = setInterval(() => {
      setProgress((p) => {
        if (p + step / DURATION >= 1) { setIndex((i) => (i + 1) % count); return 0; }
        return p + step / DURATION;
      });
    }, step);
    return () => clearInterval(t);
  }, [count, paused]);

  useEffect(() => { setIndex(0); setProgress(0); }, [slides.length]);

  const slide = useMemo(() => slides[index] || slides[0], [slides, index]);

  if (!slide) {
    return <section className="hero is-empty"><span className="spinner" /></section>;
  }

  const type = slide.media_type === 'tv' ? 'tv' : 'movie';
  const title = titleOf(slide);
  // Sur une liaison encombrée, on ne propose même pas le grand fond : à trois
  // mètres, 780 px suffisent et l'écran met un tiers du temps à s'afficher.
  const fonds = liaisonLente() ? FONDS_ECONOMIE : FONDS_NORMAL;
  const bg = backdrop(slide.backdrop_path, fonds[0]);
  const poster = img(slide.poster_path, 'w342');
  const rating = ratingOf(slide);
  const year = yearOf(slide);
  const runtime = runtimeOf(slide.runtime);
  const tags = genreNames((slide.genre_ids || []).slice(0, 3), genres[type === 'tv' ? 'tv' : 'movie']);
  const overview = (slide.overview || '').trim();

  return (
    <section
      className="hero"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; setPaused(true); }}
      onTouchMove={(e) => {
        if (touch.current === null) return;
        const dx = e.touches[0].clientX - touch.current;
        if (Math.abs(dx) > 55) { go(dx < 0 ? 1 : -1); touch.current = null; }
      }}
      onTouchEnd={() => { touch.current = null; setPaused(false); }}
    >
      <div className="hero-media" key={`media-${slide.id}`}>
        {bg && (
          <img
            className="hero-bg"
            src={bg}
            srcSet={fonds.map((t) => `${backdrop(slide.backdrop_path, t)} ${t.slice(1)}w`).join(', ')}
            sizes="100vw"
            alt=""
            aria-hidden="true"
            decoding="async"
            width="1920"
            height="1080"
          />
        )}
        <div className="hero-scrim" />
        <div className="hero-vignette" />
      </div>

      <div className="hero-content" key={slide.id}>
        <div className="hero-copy">
          {/* Le titre d'abord : c'est lui qu'on cherche. La mention « à la une »
              et le compteur de slide passent dessous, en signature. */}
          <Link to={`/title/${type}/${slide.id}`} className="hero-title-link">
            <h1 className="hero-title">{title}</h1>
          </Link>
          <span className="hero-eyebrow">
            <span className="eyebrow-line" aria-hidden="true" />
            {type === 'tv' ? 'Série à la une' : 'Film à la une'} · {index + 1} / {count}
          </span>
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
          </div>
        </div>

        {poster && (
          <Link to={`/title/${type}/${slide.id}`} className="hero-poster" aria-label={`Fiche de ${title}`}>
            <img src={poster} alt={title} />
            <span className="hero-poster-glow" aria-hidden="true" />
            <span className="hero-poster-cta">Voir la fiche</span>
          </Link>
        )}
      </div>

      {count > 1 && (
        <>
          <div className="hero-nav" role="group" aria-label="Naviguer dans la une">
            <button onClick={() => go(-1)} aria-label="Précédent"><ChevronLeft size={20} /></button>
            <button onClick={() => go(1)} aria-label="Suivant"><ChevronRight size={20} /></button>
          </div>

          <div className="hero-switch" role="tablist" aria-label="Contenus à la une">
            {slides.map((sl, i) => (
              <button
                key={sl.id}
                type="button"
                role="tab"
                aria-selected={i === index}
                className={`hero-tab ${i === index ? 'is-on' : ''}`}
                onClick={() => { setIndex(i); setProgress(0); }}
                title={titleOf(sl)}
              >
                {sl.label || titleOf(sl)}
                {i === index && <span className="hero-dot-fill" style={{ transform: `scaleX(${progress})` }} />}
              </button>
            ))}
          </div>
        </>
      )}

      <a href="#rows" className="hero-scroll" aria-label="Défiler vers les catalogues">
        <ChevronLeft size={18} className="rot" />
      </a>
    </section>
  );
}
