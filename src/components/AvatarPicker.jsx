import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Shuffle, X, Search as SearchIcon } from 'lucide-react';
import { useAvatars } from '../context/ProfilesContext';
import { avatarSrc } from '../lib/site';

const PAGE = 240;       // rendu paginé : 1190 <img> d'un coup saturerait le DOM
const SECTION = 96;     // par catégorie, quand rien n'est filtré

/**
 * Sélecteur d'avatars Netflix, rangé par catégorie.
 *
 * Sans filtre → sections groupées par catégorie (Séries cultes, Animation &
 * mangas, Science-fiction & fantastique…) avec en-têtes collants. Avec une
 * catégorie ou une recherche → grille plate paginée, plus rapide à parcourir.
 */
export default function AvatarPicker({ value, onChange, onClose, title = 'Choisis un avatar' }) {
  const { avatars, loading } = useAvatars();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [show, setShow] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const searchRef = useRef(null);
  const scrollRef = useRef(null);

  const categories = useMemo(() => {
    const counts = new Map();
    for (const a of avatars) counts.set(a.category, (counts.get(a.category) || 0) + 1);
    return [...counts.entries()].sort((x, y) => y[1] - x[1]);
  }, [avatars]);

  const shows = useMemo(() => {
    const counts = new Map();
    for (const a of avatars) if (!category || a.category === category) counts.set(a.show, (counts.get(a.show) || 0) + 1);
    return [...counts.entries()].sort((x, y) => x[0].localeCompare(y[0], 'fr'));
  }, [avatars, category]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return avatars.filter(
      (a) =>
        (!category || a.category === category) &&
        (!show || a.show === show) &&
        (!q || a.name.toLowerCase().includes(q) || a.show.toLowerCase().includes(q))
    );
  }, [avatars, query, category, show]);

  const grouped = !query.trim() && !category && !show;
  const visible = grouped ? filtered : filtered.slice(0, limit);

  useEffect(() => { searchRef.current?.focus(); }, []);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    setLimit(PAGE);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [query, category, show]);

  const pickRandom = useCallback(() => {
    const pool = filtered.length ? filtered : avatars;
    if (pool.length) onChange?.(pool[Math.floor(Math.random() * pool.length)].id);
  }, [filtered, avatars, onChange]);

  const Tile = useCallback(({ a }) => {
    const selected = a.id === value;
    return (
      <li>
        <button
          type="button"
          className={`av-tile ${selected ? 'is-selected' : ''}`}
          onClick={() => onChange?.(a.id)}
          title={`${a.name} · ${a.show}`}
          aria-label={a.name}
          aria-pressed={selected}
        >
          <img src={avatarSrc(a.id)} alt="" loading="lazy" decoding="async" width="160" height="160" />
          <span className="av-name">{a.name}</span>
          {selected && <span className="av-check"><Check size={13} /></span>}
        </button>
      </li>
    );
  }, [value, onChange]);

  const sections = useMemo(() => {
    if (!grouped) return [];
    return categories.map(([name, count]) => ({
      name,
      count,
      rows: avatars.filter((a) => a.category === name).slice(0, SECTION),
    }));
  }, [grouped, categories, avatars]);

  return (
    <div className="av-overlay" role="presentation" onClick={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div className="av-modal" role="dialog" aria-modal="true" aria-label={title}>
        <header className="av-head">
          <div>
            <h3 className="av-title">{title}</h3>
            <p className="av-sub">
              {loading
                ? 'Chargement de la galerie…'
                : `${filtered.length} avatar${filtered.length > 1 ? 's' : ''} · ${categories.length} catégories · ${avatars.length} au total`}
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer le sélecteur">
            <X size={18} />
          </button>
        </header>

        <div className="av-tools">
          <div className="av-field">
            <SearchIcon size={15} aria-hidden="true" />
            <input
              ref={searchRef}
              className="av-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher un personnage (Vecna, Retsuko, Wednesday…)"
              aria-label="Rechercher un avatar"
            />
          </div>
          <select className="av-select" value={show} onChange={(e) => setShow(e.target.value)} aria-label="Filtrer par série">
            <option value="">Toutes les séries</option>
            {shows.map(([name, n]) => (
              <option key={name} value={name}>{name} ({n})</option>
            ))}
          </select>
          <button type="button" className="btn btn-ghost av-random" onClick={pickRandom} disabled={!filtered.length}>
            <Shuffle size={15} /> Aléatoire
          </button>
        </div>

        <div className="av-cats" role="tablist" aria-label="Catégories d'avatars">
          <button type="button" role="tab" aria-selected={!category} className={`av-cat ${!category ? 'is-on' : ''}`} onClick={() => setCategory('')}>
            Toutes <em>{avatars.length}</em>
          </button>
          {categories.map(([name, n]) => (
            <button
              key={name}
              type="button"
              role="tab"
              aria-selected={category === name}
              className={`av-cat ${category === name ? 'is-on' : ''}`}
              onClick={() => setCategory(name)}
            >
              {name} <em>{n}</em>
            </button>
          ))}
        </div>

        {!loading && filtered.length === 0 ? (
          <p className="av-none">Aucun avatar pour « {query} » dans cette catégorie. Essaie un autre nom.</p>
        ) : (
          <div className="av-scroll" ref={scrollRef}>
            {grouped ? (
              sections.map((sec) => (
                <section key={sec.name} className="av-section">
                  <h4 className="av-sec-head">
                    {sec.name} <em>{sec.count}</em>
                  </h4>
                  <ul className="av-grid">
                    {sec.rows.map((a) => <Tile key={a.id} a={a} />)}
                  </ul>
                </section>
              ))
            ) : (
              <>
                <ul className="av-grid">
                  {visible.map((a) => <Tile key={a.id} a={a} />)}
                </ul>
                {visible.length < filtered.length && (
                  <button type="button" className="btn btn-ghost av-more" onClick={() => setLimit((l) => l + PAGE)}>
                    Afficher {Math.min(PAGE, filtered.length - visible.length)} avatars de plus
                  </button>
                )}
              </>
            )}
            {loading && <p className="av-none">Chargement des avatars…</p>}
          </div>
        )}
      </div>
    </div>
  );
}
