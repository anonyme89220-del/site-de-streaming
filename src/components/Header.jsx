import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Search, Menu, X, Bookmark, Sparkles, ArrowRight } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { multiSearch, titleOf, typeOf, yearOf, img } from '../lib/tmdb';
import { getAllChannels } from '../lib/fluxora';
import ChannelLogo from './ChannelLogo';
import ProfileMenu from './ProfileMenu';

const NAV = [
  { to: '/', label: 'Accueil', end: true },
  { to: '/films', label: 'Films' },
  { to: '/series', label: 'Séries' },
  { to: '/tv', label: 'TV en direct', live: true },
  { to: '/sagas', label: 'Sagas' },
];

export default function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState(null);
  const [channelHits, setChannelHits] = useState([]);
  const [mobile, setMobile] = useState(false);
  const inputRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();
  const { favorites } = useLibrary();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
    setMobile(false);
    setQuery('');
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults(null);
      setChannelHits([]);
      return;
    }
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const [data, channels] = await Promise.all([
          multiSearch(q),
          getAllChannels().catch(() => []),
        ]);
        if (cancelled) return;
        setResults((data.results || []).filter((r) => r.media_type === 'movie' || r.media_type === 'tv').slice(0, 6));
        setChannelHits(channels.filter((c) => c.name.toLowerCase().includes(q.toLowerCase())).slice(0, 3));
      } catch {
        if (!cancelled) setResults([]);
      }
    }, 260);
    return () => { cancelled = true; clearTimeout(t); };
  }, [query]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const submit = (e) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setOpen(false);
    navigate(`/recherche?q=${encodeURIComponent(q)}`);
  };

  return (
    <header className={`site-header ${scrolled ? 'is-scrolled' : ''}`}>
      <div className="header-inner">
        <Link to="/" className="brand" aria-label="ORION — Accueil">
          <svg className="brand-mark" viewBox="0 0 40 40" fill="none" aria-hidden="true">
            <circle cx="20" cy="20" r="12.5" stroke="currentColor" strokeWidth="1.8" />
            <ellipse cx="20" cy="20" rx="16.5" ry="5.8" stroke="currentColor" strokeWidth="1.4" transform="rotate(-28 20 20)" opacity=".7" />
            <circle cx="20" cy="20" r="3.2" fill="currentColor" />
          </svg>
          <span className="brand-name">ORION</span>
        </Link>

        <nav className={`main-nav ${mobile ? 'is-open' : ''}`} aria-label="Navigation principale">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `nav-link ${isActive ? 'is-active' : ''}`}
            >
              {item.label}
              {item.live && <span className="nav-live-dot" aria-hidden="true" />}
            </NavLink>
          ))}
        </nav>

        <div className="header-actions">
          <button
            className={`icon-btn ${open ? 'is-active' : ''}`}
            onClick={() => setOpen((v) => !v)}
            aria-label="Rechercher"
            title="Rechercher (Ctrl+K)"
          >
            <Search size={19} />
          </button>
          <ProfileMenu />
          <Link to="/ma-liste" className="icon-btn list-btn" aria-label="Ma liste" title="Ma liste">
            <Bookmark size={19} />
            {favorites.length > 0 && <span className="count-dot">{favorites.length}</span>}
          </Link>
          <button className="icon-btn menu-btn" onClick={() => setMobile((v) => !v)} aria-label="Menu">
            {mobile ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {open && (
        <div className="search-panel">
          <form className="search-form" onSubmit={submit}>
            <Search size={19} className="search-form-icon" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher un film, une série ou une chaîne TV…"
              aria-label="Recherche"
            />
            {query && <button type="button" className="search-clear" onClick={() => setQuery('')} aria-label="Effacer"><X size={16} /></button>}
            <button type="submit" className="search-submit">Rechercher <ArrowRight size={15} /></button>
          </form>

          {query.trim() && (
            <div className="search-dropdown">
              {results?.length === 0 && channelHits.length === 0 && (
                <p className="search-empty">Aucun résultat pour « {query} ».</p>
              )}
              {results?.map((item) => {
                const t = typeOf(item);
                return (
                  <Link key={`${t}-${item.id}`} to={`/title/${t}/${item.id}`} className="search-hit">
                    <div className="search-hit-img">
                      {img(item.poster_path, 'w92') ? <img src={img(item.poster_path, 'w92')} alt="" /> : <Sparkles size={18} />}
                    </div>
                    <div className="search-hit-text">
                      <strong>{titleOf(item)}</strong>
                      <span>{t === 'tv' ? 'Série' : 'Film'} · {yearOf(item) || '—'}</span>
                    </div>
                  </Link>
                );
              })}
              {channelHits.map((c) => (
                <Link key={c.slug} to={`/tv/watch/${c.slug}`} className="search-hit">
                  <ChannelLogo channel={c} size="sm" className="search-hit-logo" />
                  <div className="search-hit-text">
                    <strong>{c.name}</strong>
                    <span><span className="live-inline" /> Chaîne TV · {c.country || 'Direct'}</span>
                  </div>
                </Link>
              ))}
              {query.trim() && (
                <button className="search-all" onClick={submit}>
                  Voir tous les résultats pour « {query} » <ArrowRight size={15} />
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </header>
  );
}
