import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Loader2, Search as SearchIcon, Tv } from 'lucide-react';
import MediaCard from '../components/MediaCard';
import { multiSearch, titleOf, typeOf, yearOf, img } from '../lib/tmdb';
import { getAllChannels } from '../lib/fluxora';

const TABS = [
  { key: 'all', label: 'Tout' },
  { key: 'movie', label: 'Films' },
  { key: 'tv', label: 'Séries' },
  { key: 'tv-channel', label: 'Chaînes TV' },
];

export default function Search() {
  const [params] = useSearchParams();
  const q = params.get('q') || '';
  const [tab, setTab] = useState('all');
  const [items, setItems] = useState([]);
  const [channels, setChannels] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!q.trim()) { setItems([]); setChannels([]); return undefined; }
    let alive = true;
    setLoading(true);
    Promise.all([
      multiSearch(q),
      getAllChannels().catch(() => []),
    ])
      .then(([data, all]) => {
        if (!alive) return;
        setItems((data.results || []).filter((r) => r.media_type === 'movie' || r.media_type === 'tv'));
        const needle = q.trim().toLowerCase();
        setChannels(all.filter((c) => c.name.toLowerCase().includes(needle)).slice(0, 40));
      })
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [q]);

  const counts = useMemo(() => ({
    all: items.length + channels.length,
    movie: items.filter((i) => typeOf(i) === 'movie').length,
    tv: items.filter((i) => typeOf(i) === 'tv').length,
    'tv-channel': channels.length,
  }), [items, channels]);

  const shown = tab === 'all'
    ? [
        ...channels.slice(0, 6).map((c) => ({ kind: 'channel', channel: c })),
        ...items.filter((i) => typeOf(i) === 'movie').slice(0, 24).map((i) => ({ kind: 'title', item: i })),
        ...items.filter((i) => typeOf(i) === 'tv').slice(0, 24).map((i) => ({ kind: 'title', item: i })),
      ]
    : tab === 'tv-channel'
      ? channels.map((c) => ({ kind: 'channel', channel: c }))
      : items.filter((i) => typeOf(i) === tab).map((i) => ({ kind: 'title', item: i }));

  return (
    <div className="page search-page">
      <div className="page-head">
        <div>
          <span className="section-eyebrow"><SearchIcon size={12} /> Recherche</span>
          <h1 className="page-title">« {q} »</h1>
          <p className="page-count">{counts.all} résultat{counts.all > 1 ? 's' : ''} · films, séries et chaînes TV</p>
        </div>
      </div>

      <div className="tabs">
        {TABS.map((t) => (
          <button key={t.key} className={`tab ${tab === t.key ? 'is-on' : ''}`} onClick={() => setTab(t.key)}>
            {t.label} <em>{counts[t.key]}</em>
          </button>
        ))}
      </div>

      {loading && <div className="catalog-loading"><Loader2 size={18} className="spin" /> Recherche en cours…</div>}
      {!loading && !q.trim() && <p className="empty">Tapez un titre dans la barre de recherche (Ctrl+K).</p>}
      {!loading && q.trim() && shown.length === 0 && <p className="empty">Aucun résultat. Essayez un autre titre.</p>}

      <div className="poster-grid">
        {shown.map((row, i) =>
          row.kind === 'channel' ? (
            <Link key={`c-${row.channel.slug}`} to={`/tv/watch/${row.channel.slug}`} className="channel-card poster-style">
              <div className="channel-logo big"><img src={row.channel.logo} alt="" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} /></div>
              <div className="channel-info">
                <strong className="channel-name">{row.channel.name}</strong>
                <span className="channel-cat"><Tv size={11} /> {row.channel.category} · {row.channel.country}</span>
              </div>
              <span className="channel-live"><i />DIRECT</span>
            </Link>
          ) : (
            <MediaCard key={`${row.item.id}-${i}`} item={row.item} type={typeOf(row.item)} />
          )
        )}
      </div>
    </div>
  );
}
