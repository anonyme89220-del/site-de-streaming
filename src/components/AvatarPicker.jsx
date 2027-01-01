import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Shuffle, X } from 'lucide-react';
import { useAvatars } from '../context/ProfilesContext';
import { avatarSrc } from '../lib/site';

const PAGE = 240;

/**
 * Sélecteur d'avatars Netflix : 1190 visuels, recherche par nom de personnage,
 * filtre par série, tirage aléatoire. Rendu paginé (240 par vague) + images
 * `loading="lazy"` : la grille complète poserait 1190 <img> dans le DOM.
 */
export default function AvatarPicker({ value, onChange, onClose, title = 'Choisis un avatar' }) {
  const { avatars, loading } = useAvatars();
  const [query, setQuery] = useState('');
  const [show, setShow] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const searchRef = useRef(null);

  // Séries disponibles, triées, avec leur nombre d'avatars.
  const shows = useMemo(() => {
    const counts = new Map();
    for (const a of avatars) counts.set(a.show, (counts.get(a.show) || 0) + 1);
    return [...counts.entries()].sort((x, y) => x[0].localeCompare(y[0], 'fr'));
  }, [avatars]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return avatars.filter(
      (a) => (!show || a.show === show) && (!q || a.name.toLowerCase().includes(q) || a.show.toLowerCase().includes(q))
    );
  }, [avatars, query, show]);

  const visible = results.slice(0, limit);

  useEffect(() => {
    searchRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => setLimit(PAGE), [query, show]);

  const pickRandom = useCallback(() => {
    const pool = results.length ? results : avatars;
    if (pool.length) onChange?.(pool[Math.floor(Math.random() * pool.length)].id);
  }, [results, avatars, onChange]);

  return (
    <div className="av-overlay" role="presentation" onClick={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div className="av-modal" role="dialog" aria-modal="true" aria-label={title}>
        <header className="av-head">
          <div>
            <h3 className="av-title">{title}</h3>
            <p className="av-sub">
              {loading
                ? 'Chargement de la galerie…'
                : `${results.length} avatar${results.length > 1 ? 's' : ''}${show ? ` · ${show}` : ` · ${shows.length} séries`}`}
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer le sélecteur">
            <X size={18} />
          </button>
        </header>

        <div className="av-tools">
          <input
            ref={searchRef}
            className="av-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un personnage (Vecna, Retsuko, Wednesday…)"
            aria-label="Rechercher un avatar"
          />
          <select className="av-select" value={show} onChange={(e) => setShow(e.target.value)} aria-label="Filtrer par série">
            <option value="">Toutes les séries</option>
            {shows.map(([name, n]) => (
              <option key={name} value={name}>{name} ({n})</option>
            ))}
          </select>
          <button type="button" className="btn btn-ghost av-random" onClick={pickRandom} disabled={!results.length}>
            <Shuffle size={15} /> Aléatoire
          </button>
        </div>

        {!loading && results.length === 0 ? (
          <p className="av-none">Aucun avatar pour « {query} ». Essaie un autre nom ou change de série.</p>
        ) : (
          <div className="av-scroll">
            <ul className="av-grid">
              {visible.map((a) => {
                const selected = a.id === value;
                return (
                  <li key={a.id}>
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
              })}
            </ul>
            {loading && <p className="av-none">Chargement des {avatars.length || '1190'} avatars…</p>}
            {visible.length < results.length && (
              <button type="button" className="btn btn-ghost av-more" onClick={() => setLimit((l) => l + PAGE)}>
                Afficher {Math.min(PAGE, results.length - visible.length)} avatars de plus
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
