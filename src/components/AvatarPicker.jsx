import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Images, Shuffle, X, Search as SearchIcon } from 'lucide-react';
import { useAvatars } from '../context/ProfilesContext';
import { assetUrl, avatarSrc } from '../lib/site';
import { nomPlateforme, ranger } from '../data/franchises';

// Liste des images publiées depuis /maj-galerie : chargée une fois par session,
// partagée entre toutes les ouvertures du sélecteur.
let galleryCache = null;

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
  const [source, setSource] = useState('netflix');
  const [gallery, setGallery] = useState(galleryCache || []);
  const [galleryLoading, setGalleryLoading] = useState(!galleryCache);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [show, setShow] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const searchRef = useRef(null);
  const scrollRef = useRef(null);

  // Tout le sélecteur travaille sur « pool » : la banque Netflix ou vos images.
  // Déclaré avant les mémos, qui en dépendent.
  const pool = source === 'galerie' ? gallery : avatars;
  const busy = source === 'netflix' ? loading : galleryLoading;

  const categories = useMemo(() => {
    const counts = new Map();
    for (const a of pool) counts.set(a.category, (counts.get(a.category) || 0) + 1);
    return [...counts.entries()].sort((x, y) => y[1] - x[1]);
  }, [pool]);

  const shows = useMemo(() => {
    const counts = new Map();
    for (const a of pool) if (!category || a.category === category) counts.set(a.show, (counts.get(a.show) || 0) + 1);
    return [...counts.entries()].sort((x, y) => x[0].localeCompare(y[0], 'fr'));
  }, [pool, category]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return pool.filter(
      (a) =>
        (!category || a.category === category) &&
        (!show || a.show === show) &&
        (!q || a.name.toLowerCase().includes(q) || a.show.toLowerCase().includes(q))
    );
  }, [pool, query, category, show]);

  // Deux niveaux d'affichage, dans l'ordre demandé : plateforme d'abord, puis
  // franchise. Vue d'ensemble = une section par plateforme ; une fois une
  // plateforme choisie = une section par franchise de cette plateforme.
  const parPlateforme = !query.trim() && !category && !show;
  const parFranchise = !query.trim() && !!category && !show;
  const grouped = parPlateforme || parFranchise;
  const visible = grouped ? filtered : filtered.slice(0, limit);

  useEffect(() => {
    if (galleryCache) { setGallery(galleryCache); setGalleryLoading(false); return; }
    let alive = true;
    fetch(assetUrl('data/gallery.json'), { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d) => {
        // Une image publiée devient un avatar classé : catégorie = la plateforme
        // (Netflix, Prime Video, Crunchyroll…), série = la franchise (One Piece,
        // Star Wars…). Le propriétaire a écrit platform/franchise dans le
        // manifeste ; à défaut, src/data/franchises.js déduit d'après le nom.
        const list = (d?.items || []).map((it) => {
          const { plateforme, franchise } = ranger(it);
          return {
            id: it.src || `images/${it.file}`,
            name: it.name || it.file,
            show: franchise || 'Sans franchise',
            category: plateforme ? nomPlateforme(plateforme) : 'À classer',
          };
        });
        galleryCache = list;
        if (alive) { setGallery(list); setGalleryLoading(false); }
      })
      .catch(() => alive && setGalleryLoading(false));
    return () => { alive = false; };
  }, []);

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
    const draw = filtered.length ? filtered : pool;
    if (draw.length) onChange?.(draw[Math.floor(Math.random() * draw.length)].id);
  }, [filtered, pool, onChange]);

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
    const groupes = parFranchise ? shows : categories;
    // Une seule catégorie (cas de « Mes images publiées ») : on suit la page
    // courante au lieu de couper à SECTION, sinon les images du fond sont
    // inatteignables — l'utilisateur ne voit jamais 563 de ses 659 images.
    // Le plafond doit suivre la pagination, sinon « Afficher plus » augmente
    // `limit` sans effet visible : chaque section restait bloquée à SECTION.
    const etages = Math.max(1, Math.round(limit / PAGE)); // 1, 2, 3…
    const parSection = groupes.length <= 1 ? limit : SECTION * etages;
    return groupes.map(([name, count]) => ({
      name,
      count,
      rows: pool
        .filter((a) => (parFranchise ? a.category === category && a.show === name : a.category === name))
        .slice(0, parSection),
    }));
  }, [grouped, parFranchise, categories, shows, category, pool, limit]);

  const affichees = grouped ? sections.reduce((n, sec) => n + sec.rows.length, 0) : visible.length;
  const reste = filtered.length - affichees;
  const plus = reste > 0;

  return (
    <div className="av-overlay" role="presentation" onClick={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div className="av-modal" role="dialog" aria-modal="true" aria-label={title}>
        <header className="av-head">
          <div>
            <h3 className="av-title">{title}</h3>
            <p className="av-sub">
              {busy
                ? 'Chargement…'
                : source === 'galerie'
                  ? `${filtered.length} image${filtered.length > 1 ? 's' : ''} sur ${pool.length} publiées par vous · ${category ? `rangées par franchise dans ${category}` : 'classées par plateforme'}`
                  : `${filtered.length} avatar${filtered.length > 1 ? 's' : ''} · ${categories.length} catégories · ${pool.length} au total`}
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer le sélecteur">
            <X size={18} />
          </button>
        </header>

        <div className="av-sources" role="tablist" aria-label="Source des avatars">
          <button
            type="button"
            role="tab"
            aria-selected={source === 'netflix'}
            className={`av-src ${source === 'netflix' ? 'is-on' : ''}`}
            onClick={() => { setSource('netflix'); setCategory(''); setShow(''); setLimit(PAGE); }}
          >
            Avatars Netflix <em>{avatars.length}</em>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={source === 'galerie'}
            className={`av-src ${source === 'galerie' ? 'is-on' : ''}`}
            onClick={() => { setSource('galerie'); setCategory(''); setShow(''); setLimit(PAGE); }}
          >
            <Images size={14} /> Mes images publiées <em>{gallery.length}</em>
          </button>
        </div>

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
            Toutes <em>{pool.length}</em>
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

        {!busy && filtered.length === 0 ? (
          <p className="av-none">{pool.length === 0 && source === 'galerie'
            ? 'Aucune image publiée pour l’instant : publiez-en depuis la zone d’ajout de la galerie.'
            : `Aucun résultat pour « ${query} » dans cette catégorie. Essaie un autre nom.`}</p>
        ) : (
          <div className="av-scroll" ref={scrollRef}>
            {grouped ? (
              <>
                {sections.map((sec) => (
                  <section key={sec.name} className="av-section">
                    <h4 className="av-sec-head">
                      {sec.name} <em>{sec.count}</em>
                    </h4>
                    <ul className="av-grid">
                      {sec.rows.map((a) => <Tile key={a.id} a={a} />)}
                    </ul>
                  </section>
                ))}
                {plus && (
                  <button type="button" className="btn btn-ghost av-more" onClick={() => setLimit((l) => l + PAGE)}>
                    Afficher {Math.min(PAGE, reste)} {source === 'galerie' ? 'image' + (Math.min(PAGE, reste) > 1 ? 's' : '') + ' de plus' : 'avatars de plus'}
                  </button>
                )}
              </>
            ) : (
              <>
                <ul className="av-grid">
                  {visible.map((a) => <Tile key={a.id} a={a} />)}
                </ul>
                {visible.length < filtered.length && (
                  <button type="button" className="btn btn-ghost av-more" onClick={() => setLimit((l) => l + PAGE)}>
                    Afficher {Math.min(PAGE, reste)} avatars de plus
                  </button>
                )}
              </>
            )}
            {busy && <p className="av-none">Chargement…</p>}
          </div>
        )}
      </div>
    </div>
  );
}
