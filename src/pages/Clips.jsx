import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Play, Plus, Check, X, ChevronDown  , Volume2 } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { getTrending, getPopularMovies, getPopularTV, getClips, titleOf, typeOf, yearOf, ratingOf, img, backdrop } from '../lib/tmdb';

/**
 * « Extraits » : fil vertical plein écran, un extrait par écran, accroc au
 * défilement (scroll-snap) comme dans l'application Netflix. Une seule iframe
 * YouTube est montée à la fois — celle du visuel centré — sinon on chargerait
 * 14 lecteurs d'un coup.
 */
export default function Clips() {
  const navigate = useNavigate();
  const { isFavorite, toggleFavorite } = useLibrary();
  const [items, setItems] = useState([]);
  const [state, setState] = useState('loading'); // loading | ready | empty | error
  const [active, setActive] = useState(0);
  const [muted, setMuted] = useState(true);
  const listRef = useRef(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [t, mv, tv] = await Promise.all([getTrending('week'), getPopularMovies(), getPopularTV()]);
        const pool = [
          ...(t.results || []),
          ...(mv.results || []),
          ...(tv.results || []).map((x) => ({ ...x, media_type: 'tv' })),
        ];
        const unique = pool.filter((x, i, arr) => arr.findIndex((y) => `${typeOf(y)}-${y.id}` === `${typeOf(x)}-${x.id}`) === i);
        const clips = await getClips(unique, 14);
        if (!alive) return;
        setItems(clips);
        setState(clips.length ? 'ready' : 'empty');
      } catch {
        if (alive) setState('error');
      }
    })();
    return () => { alive = false; };
  }, []);

  // Désigne l'extrait centré : c'est le seul qui monte son lecteur.
  useEffect(() => {
    if (!items.length || !listRef.current) return undefined;
    const slides = [...listRef.current.querySelectorAll('.clip-slide')];
    const root = listRef.current;

    if (typeof IntersectionObserver === 'function') {
      const io = new IntersectionObserver(
        (entries) => {
          const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
          if (visible) setActive(slides.indexOf(visible.target));
        },
        { root, threshold: [0.55, 0.8] }
      );
      slides.forEach((s) => io.observe(s));
      return () => io.disconnect();
    }

    // Repli : iOS Safari < 12.2 (et quelques webviews) n'ont pas d'IntersectionObserver.
    // Sans cette branche, la page « Extraits » planterait carrément au montage.
    const pick = () => {
      const box = root.getBoundingClientRect();
      const mid = box.top + box.height / 2;
      let best = 0;
      let dist = Infinity;
      slides.forEach((el, i) => {
        const r = el.getBoundingClientRect();
        const d = Math.abs(r.top + r.height / 2 - mid);
        if (d < dist) { dist = d; best = i; }
      });
      setActive(best);
    };
    root.addEventListener('scroll', pick, { passive: true });
    window.addEventListener('resize', pick);
    pick();
    return () => {
      root.removeEventListener('scroll', pick);
      window.removeEventListener('resize', pick);
    };
  }, [items.length]);

  const jump = useCallback((i) => {
    const el = listRef.current?.querySelectorAll('.clip-slide')[i];
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); jump(Math.min(items.length - 1, active + 1)); }
      if (e.key === 'ArrowUp') { e.preventDefault(); jump(Math.max(0, active - 1)); }
      if (e.key === 'Escape') navigate('/');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, items.length, jump, navigate]);

  const total = items.length;

  if (state === 'loading') {
    return (
      <div className="clips is-loading">
        <span className="spinner" />
        <p className="clips-note">Recherche des bandes-annonces…</p>
      </div>
    );
  }

  if (state === 'error' || state === 'empty') {
    return (
      <div className="clips is-empty">
        <h1 className="clips-title">Aucun extrait pour le moment</h1>
        <p className="clips-note">
          {state === 'error' ? 'TMDB ne répond pas.' : 'Les titres du moment n’ont pas d’extrait publié.'}
        </p>
        <Link to="/" className="btn btn-primary">Retour à l’accueil</Link>
      </div>
    );
  }

  return (
    <div className="clips" ref={listRef}>
      <header className="clips-head">
        <span className="clips-brand">Extraits</span>
        <span className="clips-count">{active + 1} / {total}</span>
        <button type="button" className="clips-mute icon-btn" onClick={() => setMuted((m) => !m)} aria-label={muted ? 'Activer le son' : 'Couper le son'}>
          <Volume2 size={17} />
        </button>
        <Link to="/" className="icon-btn clips-close" aria-label="Fermer"><X size={18} /></Link>
      </header>

      {items.map((item, i) => {
        const type = typeOf(item);
        const isActive = i === active;
        const saved = isFavorite(type, item.id);
        const bg = backdrop(item.backdrop_path) || img(item.poster_path, 'w500');
        return (
          <section key={`${type}-${item.id}`} className={`clip-slide ${isActive ? 'is-active' : ''}`} aria-current={isActive}>
            {bg && <img className="clip-bg" src={bg} alt="" aria-hidden="true" loading={i < 2 ? 'eager' : 'lazy'} />}
            <div className="clip-scrim" />

            {isActive && item.clipKey && (
              <div className="clip-player">
                <iframe
                  key={`${item.clipKey}-${muted ? 'm' : 's'}`}
                  title={`Extrait — ${titleOf(item)}`}
                  src={`https://www.youtube-nocookie.com/embed/${item.clipKey}?autoplay=1&mute=${muted ? 1 : 0}&rel=0&modestbranding=1&playsinline=1`}
                  allow="autoplay; encrypted-media; picture-in-picture"
                  allowFullScreen
                />
              </div>
            )}

            <div className="clip-info">
              <span className="clip-eyebrow">{type === 'tv' ? 'Série' : 'Film'} · extrait {i + 1}</span>
              <h2 className="clip-name">{titleOf(item)}</h2>
              <p className="clip-facts">
                {yearOf(item) && <span>{yearOf(item)}</span>}
                {ratingOf(item) && <span className="fact rating"><Check size={11} /> {ratingOf(item)}</span>}
                <span>{item.clipName || 'Bande-annonce'}</span>
              </p>
              <div className="clip-actions">
                <button type="button" className="btn btn-primary" onClick={() => navigate(`/watch/${type}/${item.id}`)}>
                  <Play size={16} fill="currentColor" /> Regarder
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => toggleFavorite(item, type)}>
                  {saved ? <Check size={16} /> : <Plus size={16} />} Ma liste
                </button>
                <Link to={`/title/${type}/${item.id}`} className="btn btn-ghost">Fiche</Link>
              </div>
            </div>

            {isActive && active < total - 1 && (
              <span className="clip-hint"><ChevronDown size={16} /> suivant</span>
            )}
          </section>
        );
      })}

      <ol className="clip-rail" aria-label="Progression des extraits">
        {items.map((item, i) => (
          <li key={`r-${item.id}`}>
            <button type="button" className={`clip-pip ${i === active ? 'is-on' : ''}`} onClick={() => jump(i)} aria-label={`Extrait ${i + 1}`} />
          </li>
        ))}
      </ol>
    </div>
  );
}
