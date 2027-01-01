import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, Loader2, ChevronLeft } from 'lucide-react';
import MediaCard from '../components/MediaCard';
import PlatformRail from '../components/PlatformRail';
import { PLATFORMS } from '../config';
import { assetUrl } from '../lib/site';
import { discover, typeOf } from '../lib/tmdb';

const TABS = [
  { key: 'all', label: 'Tout' },
  { key: 'movie', label: 'Films' },
  { key: 'tv', label: 'Séries' },
];
const PAGE_SIZE = 24;

/**
 * Page « Plateforme » : le catalogue réellement disponible chez le service,
 * en France, via le filtre with_watch_providers de TMDB.
 */
export default function Platform() {
  const { slug } = useParams();
  const platform = useMemo(() => PLATFORMS.find((p) => p.slug === slug), [slug]);
  const [tab, setTab] = useState('all');
  const [movies, setMovies] = useState([]);
  const [series, setSeries] = useState([]);
  const [counts, setCounts] = useState({ movie: 0, tv: 0 });
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!platform) { setLoading(false); return undefined; }
    let alive = true;
    setLoading(true);
    setFailed(false);
    Promise.all([
      discover('movie', { provider: platform.provider, page: 1 }),
      discover('tv', { provider: platform.provider, page: 1 }),
    ])
      .then(([m, t]) => {
        if (!alive) return;
        setMovies(m.results || []);
        setSeries(t.results || []);
        setCounts({ movie: m.total_results || 0, tv: t.total_results || 0 });
      })
      .catch(() => alive && setFailed(true))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [platform]);

  useEffect(() => { setLimit(PAGE_SIZE); }, [tab, platform]);

  if (!platform) {
    return (
      <div className="page plat-page">
        <div className="notice">
          <AlertTriangle size={16} />
          <span>Plateforme inconnue.</span>
          <Link to="/" className="btn btn-mini"><ChevronLeft size={14} /> Retour à l'accueil</Link>
        </div>
        <PlatformRail />
      </div>
    );
  }

  const pool = [
    ...movies.map((i) => ({ item: i, type: typeOf(i) })),
    ...series.map((i) => ({ item: i, type: typeOf(i) })),
  ];
  const shown = (tab === 'all' ? pool : pool.filter((r) => r.type === tab)).slice(0, limit);
  const total = counts.movie + counts.tv;

  return (
    <div
      className="page plat-page"
      style={{ '--tint': platform.tint, '--bg': platform.bg, '--mark': platform.mark, '--logo': `url(${assetUrl(platform.logo)})` }}
    >
      <header className="plat-hero">
        <Link to="/" className="plat-back"><ChevronLeft size={15} /> Accueil</Link>
        <span className="plat-hero-mark" aria-hidden="true" />
        <div className="plat-hero-text">
          <span className="section-eyebrow">Plateforme</span>
          <h1 className="page-title">{platform.name}</h1>
          <p className="page-count">
            {loading ? 'Catalogue en cours…' : `${total.toLocaleString('fr-FR')} titre${total > 1 ? 's' : ''} disponibles en France`}
          </p>
        </div>
      </header>

      {failed && (
        <div className="notice">
          <AlertTriangle size={16} />
          <span>Impossible de charger le catalogue de {platform.name} pour l'instant.</span>
        </div>
      )}

      <div className="tabs">
        {TABS.map((t) => (
          <button key={t.key} className={`tab ${tab === t.key ? 'is-on' : ''}`} onClick={() => setTab(t.key)}>
            {t.label} <em>{t.key === 'all' ? total : (t.key === 'movie' ? counts.movie : counts.tv)}</em>
          </button>
        ))}
      </div>

      {loading && <div className="catalog-loading"><Loader2 size={18} className="spin" /> Chargement du catalogue…</div>}

      <div className="poster-grid">
        {shown.map(({ item, type }, i) => (
          <MediaCard key={`${type}-${item.id}-${i}`} item={item} type={type} />
        ))}
      </div>

      {!loading && shown.length === limit && (
        <div className="plat-more">
          <button className="btn btn-ghost" onClick={() => setLimit((v) => v + PAGE_SIZE)}>Voir plus de titres</button>
        </div>
      )}

      <section className="plat-switch">
        <h2 className="section-title">Les autres plateformes</h2>
        <PlatformRail />
      </section>
    </div>
  );
}
