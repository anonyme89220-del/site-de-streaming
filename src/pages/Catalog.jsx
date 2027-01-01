import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, X, Loader2, ChevronDown } from 'lucide-react';
import MediaCard from '../components/MediaCard';
import { discover, getGenres } from '../lib/tmdb';

const sortsFor = (type) => [
  { key: 'popularity.desc', label: 'Populaires' },
  { key: type === 'tv' ? 'first_air_date.desc' : 'primary_release_date.desc', label: 'Plus récents' },
  { key: 'vote_average.desc', label: 'Mieux notés' },
  { key: 'title.asc', label: 'A → Z' },
];

const DECADE_YEARS = [2027, 2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2016, 2013, 2010, 2005];

export default function Catalog({ type, title, tagline }) {
  const [params, setParams] = useSearchParams();
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ page: 1, total_pages: 1, total_results: 0 });
  const [genres, setGenres] = useState([]);
  const [loading, setLoading] = useState(true);
  // « Afficher plus » : les pages suivantes s'ajoutent à la grille au lieu de
  // la remplacer, comme sur une rangée de plateforme.
  const [pagesChargees, setPagesChargees] = useState(1);
  const [plusEnCours, setPlusEnCours] = useState(false);

  const sorts = useMemo(() => sortsFor(type), [type]);
  const genre = params.get('genre') || '';
  const sort = params.get('sort') || 'popularity.desc';
  const year = params.get('year') || '';
  const page = Number(params.get('page') || 1);

  useEffect(() => {
    getGenres().then((g) => setGenres(type === 'tv' ? g.tv : g.movie)).catch(() => {});
  }, [type]);

  const requete = useMemo(
    () => ({ genre, sort, year: year || undefined, vote: sort === 'vote_average.desc' ? 7.5 : 0 }),
    [genre, sort, year]
  );

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setPagesChargees(1);
    discover(type, { ...requete, page })
      .then((data) => {
        if (!alive) return;
        setItems(data.results || []);
        setMeta({ page: data.page || 1, total_pages: data.total_pages || 1, total_results: data.total_results || 0 });
        window.scrollTo({ top: 0, behavior: 'smooth' });
      })
      .catch(() => alive && setItems([]))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [type, page, requete]);

  const plafond = Math.min(meta.total_pages || 1, 500);
  const chargerPlus = () => {
    const suivante = meta.page + pagesChargees;
    if (suivante > plafond) return;
    setPlusEnCours(true);
    discover(type, { ...requete, page: suivante })
      .then((data) => {
        const nouveaux = data.results || [];
        setItems((liste) => {
          const vus = new Set(liste.map((x) => x.id));
          return [...liste, ...nouveaux.filter((x) => !vus.has(x.id))];
        });
        setPagesChargees((n) => n + 1);
      })
      .catch(() => {})
      .finally(() => setPlusEnCours(false));
  };

  const setParam = useMemo(
    () => (key, value) => {
      const next = new URLSearchParams(params);
      if (!value) next.delete(key); else next.set(key, String(value));
      if (key !== 'page') next.delete('page');
      setParams(next, { replace: true });
    },
    [params, setParams]
  );

  const activeFilters = [genre, year].filter(Boolean).length;

  return (
    <div className="page catalog-page">
      <div className="page-head">
        <div>
          <span className="section-eyebrow">{tagline}</span>
          <h1 className="page-title">{title}</h1>
          <p className="page-count">
            {meta.total_results.toLocaleString('fr-FR')} titres
            {' '}· {items.length.toLocaleString('fr-FR')} affichés
            {plafond > 1 ? ` · page ${meta.page} sur ${plafond}` : ''}
          </p>
        </div>
      </div>

      <div className="filter-bar">
        <span className="filter-label"><SlidersHorizontal size={14} /> Filtrer</span>
        <div className="filter-scroll">
          <button className={`chip ${!genre ? 'is-on' : ''}`} onClick={() => setParam('genre', '')}>Tous</button>
          {genres.map((g) => (
            <button key={g.id} className={`chip ${genre === String(g.id) ? 'is-on' : ''}`} onClick={() => setParam('genre', g.id)}>
              {g.name}
            </button>
          ))}
        </div>
        {activeFilters > 0 && (
          <button className="chip clear" onClick={() => setParams(new URLSearchParams(sort !== 'popularity.desc' ? { sort } : {}), { replace: true })}>
            <X size={13} /> Réinitialiser
          </button>
        )}
      </div>

      <div className="filter-bar secondary">
        <div className="filter-scroll">
          {sorts.map((s) => (
            <button key={s.key} className={`chip ${sort === s.key ? 'is-on' : ''}`} onClick={() => setParam('sort', s.key === 'popularity.desc' ? '' : s.key)}>
              {s.label}
            </button>
          ))}
        </div>
        <span className="filter-sep" aria-hidden="true" />
        <div className="filter-scroll">
          {DECADE_YEARS.map((y) => (
            <button key={y} className={`chip ${year === String(y) ? 'is-on' : ''}`} onClick={() => setParam('year', y)}>
              {y}
            </button>
          ))}
        </div>
      </div>

      {loading && (
        <div className="catalog-loading"><Loader2 size={18} className="spin" /> Chargement du catalogue…</div>
      )}

      {!loading && items.length === 0 && <p className="empty">Aucun résultat avec ces filtres.</p>}

      <div className="poster-grid">
        {items.map((item, i) => (
          <MediaCard key={`${item.id}-${i}`} item={item} type={type} />
        ))}
      </div>

      {!loading && items.length > 0 && meta.page + pagesChargees <= plafond && (
        <div className="grid-more">
          <button className="btn btn-ghost" type="button" onClick={chargerPlus} disabled={plusEnCours}>
            {plusEnCours ? <Loader2 size={16} className="spin" /> : <ChevronDown size={16} />}
            Afficher plus de titres
          </button>
        </div>
      )}

      {/* Une fois les pages suivantes ajoutées à la grille, « Précédent / Suivant »
          n'a plus de sens : on garde le bouton « Afficher plus » comme seule sortie. */}
      {pagesChargees === 1 && (
      <nav className="pagination" aria-label="Pagination">
        <button className="btn btn-ghost" disabled={meta.page <= 1} onClick={() => setParam('page', meta.page - 1)}>Précédent</button>
        <span className="page-indicator">Page {meta.page} <em>/ {Math.min(meta.total_pages, 500)}</em></span>
        <button className="btn btn-ghost" disabled={meta.page >= meta.total_pages} onClick={() => setParam('page', meta.page + 1)}>Suivant</button>
      </nav>
      )}
    </div>
  );
}
