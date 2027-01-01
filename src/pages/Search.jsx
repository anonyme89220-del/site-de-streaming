import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Loader2, Search as SearchIcon, X, ArrowRight, TrendingUp } from 'lucide-react';
import MediaCard from '../components/MediaCard';
import ChannelCard from '../components/ChannelCard';
import { multiSearch, typeOf, getTrending, titleOf } from '../lib/tmdb';
import { getAllChannels } from '../lib/fluxora';

const TABS = [
  { key: 'all', label: 'Tout' },
  { key: 'movie', label: 'Films' },
  { key: 'tv', label: 'Séries' },
  { key: 'tv-channel', label: 'Chaînes TV' },
];
const IDÉE = ['Stranger Things', 'Dune', 'La Cage', 'Arthur', 'Foot', 'Naruto', 'Kaamelott', 'Batman'];

/**
 * Page Recherche.
 *
 * ⚠ Elle doit contenir son PROPRE champ de saisie : y arriver par le dock du bas
 * (ou par un lien direct /recherche) sans clavier physique ne doit pas mener à une
 * page muette. L'ancienne version ne lisait que « ?q= » : la tuile « Recherche »
 * de la barre du bas donnait donc un écran vide et injoignable.
 */
export default function Search() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const [draft, setDraft] = useState(q);
  const [tab, setTab] = useState('all');
  const [items, setItems] = useState([]);
  const [channels, setChannels] = useState([]);
  const [ideas, setIdeas] = useState([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef(null);
  const firstRun = useRef(true);

  // Le champ suit l'URL (liens partagés, bouton rétro), sans battre pendant la frappe.
  useEffect(() => {
    setDraft((cur) => (cur === q ? cur : q));
    if (firstRun.current) {
      firstRun.current = false;
      // Arrivée par le dock ou Ctrl+K : le curseur est déjà dans la case.
      const id = window.setTimeout(() => inputRef.current?.focus(), 60);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [q]);

  // frappes → URL (replace) après 300 ms : l'URL reste le seul état de la recherche
  useEffect(() => {
    if (draft === q) return undefined;
    const id = window.setTimeout(() => {
      const next = new URLSearchParams(params);
      if (draft.trim()) next.set('q', draft.trim()); else next.delete('q');
      setParams(next, { replace: true });
    }, 300);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);

  useEffect(() => {
    getTrending('week').then((d) => {
      setIdeas((d.results || []).slice(0, 6).map((r) => titleOf(r)));
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!q.trim()) { setItems([]); setChannels([]); setLoading(false); return undefined; }
    let alive = true;
    setLoading(true);
    Promise.all([multiSearch(q), getAllChannels().catch(() => [])])
      .then(([data, all]) => {
        if (!alive) return;
        setItems((data.results || []).filter((r) => r.media_type === 'movie' || r.media_type === 'tv'));
        const needle = q.trim().toLowerCase();
        setChannels(all.filter((c) => c.name.toLowerCase().includes(needle)).slice(0, 40));
      })
      .catch(() => alive && (setItems([]), setChannels([])))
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

  const suggestions = ideas.length ? ideas : IDÉE;

  return (
    <div className="page search-page">
      <div className="page-head">
        <div>
          <span className="section-eyebrow"><SearchIcon size={12} /> Recherche</span>
          <h1 className="page-title">{q.trim() ? `« ${q.trim()} »` : 'Que voulez-vous regarder ?'}</h1>
          <p className="page-count">
            {q.trim()
              ? `${counts.all} résultat${counts.all > 1 ? 's' : ''} · films, séries et chaînes TV`
              : 'Films, séries et chaînes TV en direct, en une seule case.'}
          </p>
        </div>
      </div>

      {/* LE champ : c'est lui qui manquait */}
      <form
        className="search-field"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          const next = new URLSearchParams(params);
          if (draft.trim()) next.set('q', draft.trim()); else next.delete('q');
          setParams(next, { replace: true });
          inputRef.current?.blur();
        }}
      >
        <SearchIcon size={19} className="search-field-icon" />
        <input
          ref={inputRef}
          className="search-field-input"
          type="search"
          inputMode="search"
          autoComplete="off"
          autoCorrect="off"
          spellCheck="false"
          placeholder="Titre, acteur, chaîne…"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          aria-label="Rechercher un film, une série ou une chaîne"
        />
        {draft && (
          <button type="button" className="search-field-clear" onClick={() => { setDraft(''); inputRef.current?.focus(); }} aria-label="Effacer">
            <X size={16} />
          </button>
        )}
        <button type="submit" className="search-field-go" aria-label="Lancer la recherche">
          <ArrowRight size={17} />
        </button>
        {loading && <Loader2 size={16} className="spin search-field-spin" />}
      </form>

      {!q.trim() && (
        <div className="search-ideas">
          <span className="search-ideas-label"><TrendingUp size={13} /> Suggestions</span>
          <div className="search-ideas-row">
            {suggestions.map((s) => (
              <button key={s} className="search-idea" onClick={() => setDraft(s)}>{s}</button>
            ))}
          </div>
        </div>
      )}

      <div className="tabs">
        {TABS.map((t) => (
          <button key={t.key} className={`tab ${tab === t.key ? 'is-on' : ''}`} onClick={() => setTab(t.key)}>
            {t.label} <em>{counts[t.key]}</em>
          </button>
        ))}
      </div>

      {loading && <div className="catalog-loading"><Loader2 size={18} className="spin" /> Recherche en cours…</div>}
      {!loading && !q.trim() && (
        <p className="empty">
          Tapez ci-dessus, ou passez par <Link to="/films" className="text-link">les films</Link>,{' '}
          <Link to="/series" className="text-link">les séries</Link> et <Link to="/tv" className="text-link">le direct</Link>.
        </p>
      )}
      {!loading && q.trim() && shown.length === 0 && <p className="empty">Aucun résultat pour « {q.trim()} ». Essayez un autre titre.</p>}

      <div className={`${tab === 'tv-channel' ? 'channel-grid' : 'poster-grid'}`}>
        {shown.map((row, i) =>
          row.kind === 'channel' ? (
            <ChannelCard key={`c-${row.channel.slug}`} channel={row.channel} />
          ) : (
            <MediaCard key={`${row.item.id}-${i}`} item={row.item} type={typeOf(row.item)} />
          )
        )}
      </div>
    </div>
  );
}
