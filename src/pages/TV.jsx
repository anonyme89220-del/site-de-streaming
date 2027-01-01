import { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Radio, Search, AlertTriangle, RefreshCw, Star, LayoutGrid, Rows3, X, ChevronLeft, ChevronRight } from 'lucide-react';
import ChannelCard from '../components/ChannelCard';
import { getAllChannels, channelCategories } from '../lib/fluxora';
import { logoCoverage, hasRealLogo } from '../lib/logos';
import { useLibrary } from '../context/LibraryContext';

const bucket = (cat = '') => {
  const c = cat.toLowerCase();
  if (/sport/.test(c)) return 'Sport';
  if (/info|news|france|general/.test(c)) return 'Info';
  if (/cinema|film|serie|telefilm/.test(c)) return 'Cinéma & Séries';
  if (/jeun|kid|enfant|draw|anime/.test(c)) return 'Jeunesse';
  if (/doc|decouverte|voyage|animaux|auto/.test(c)) return 'Découverte';
  if (/musique|music|clip/.test(c)) return 'Musique';
  return 'Autres';
};

function Rail({ title, hint, channels, withArrows = true }) {
  const ref = useRef(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  if (!channels.length) return null;
  const scroll = (dir) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * Math.max(el.clientWidth * 0.8, 320), behavior: 'smooth' });
  };
  return (
    <section className="row-section">
      <div className="row-head">
        <div>
          <span className="section-eyebrow">{hint}</span>
          <h2 className="section-title">{title}</h2>
        </div>
        {withArrows && (
          <div className="rail-arrows">
            <button onClick={() => scroll(-1)} disabled={edges.start} aria-label="Précédent"><ChevronLeft size={18} /></button>
            <button onClick={() => scroll(1)} disabled={edges.end} aria-label="Suivant"><ChevronRight size={18} /></button>
          </div>
        )}
      </div>
      <div className="rail-wrap">
        <div
          className="channel-rail"
          ref={ref}
          onScroll={(e) => {
            const el = e.currentTarget;
            setEdges({ start: el.scrollLeft <= 4, end: el.scrollLeft >= el.scrollWidth - el.clientWidth - 4 });
          }}
        >
          {channels.map((c) => <ChannelCard key={c.slug} channel={c} />)}
        </div>
        <span className={`rail-fade rail-fade--l ${edges.start ? 'is-hidden' : ''}`} />
        <span className={`rail-fade rail-fade--r ${edges.end ? 'is-hidden' : ''}`} />
      </div>
    </section>
  );
}

export default function TV() {
  const [channels, setChannels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [cat, setCat] = useState('');
  const [q, setQ] = useState('');
  const [mode, setMode] = useState('rails');
  const { favChannels } = useLibrary();

  const load = (force = true) => {
    setLoading(true);
    setError(false);
    getAllChannels({ force })
      .then(setChannels)
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(false); }, []);

  const categories = useMemo(() => channelCategories(channels), [channels]);
  const coverage = useMemo(() => logoCoverage(channels), [channels]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return channels.filter((c) =>
      (!cat || (c.category || 'Autres') === cat) &&
      (!needle || `${c.name} ${c.category} ${c.country}`.toLowerCase().includes(needle))
    );
  }, [channels, cat, q]);

  const sorted = useMemo(
    () => [...filtered].sort((a, b) => Number(hasRealLogo(b)) - Number(hasRealLogo(a)) || a.name.localeCompare(b.name, 'fr')),
    [filtered]
  );

  const byBucket = useMemo(() => {
    const map = new Map();
    sorted.forEach((c) => {
      const key = bucket(c.category);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(c);
    });
    const order = ['Cinéma & Séries', 'Sport', 'Info', 'Découverte', 'Jeunesse', 'Musique', 'Autres'];
    return [...map.entries()].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
  }, [sorted]);

  const favSet = useMemo(() => {
    const bySlug = new Map(channels.map((c) => [c.slug, c]));
    return favChannels.map((f) => bySlug.get(f.slug)).filter(Boolean);
  }, [channels, favChannels]);

  return (
    <div className="page tv-page">
      <header className="tv-masthead">
        <div className="tv-masthead-copy">
          <span className="section-eyebrow"><span className="live-inline" /> Diffusion continue · {channels.length.toLocaleString('fr-FR')} chaînes</span>
          <h1 className="page-title">TV en direct</h1>
          <p className="tv-lede">
            Généralistes françaises, sport, cinéma, information et chaînes internationales.
            {coverage.covered ? ` ${coverage.covered} logos officiels reconnus (${coverage.pct} %).` : ''}
          </p>
        </div>
        <div className="tv-masthead-tools">
          <div className="tv-search">
            <Search size={17} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="TF1, beIN, Eurosport, Arte…" aria-label="Rechercher une chaîne" />
            {q && <button onClick={() => setQ('')} aria-label="Effacer"><X size={15} /></button>}
          </div>
          <div className="tv-viewmode" role="group" aria-label="Affichage">
            <button className={mode === 'rails' ? 'is-on' : ''} onClick={() => setMode('rails')}><Rows3 size={15} /> Par thèmes</button>
            <button className={mode === 'grid' ? 'is-on' : ''} onClick={() => setMode('grid')}><LayoutGrid size={15} /> Mosaïque</button>
          </div>
        </div>
      </header>

      <div className="tv-filterbar">
        <button className={`chip ${!cat ? 'is-on' : ''}`} onClick={() => setCat('')}>
          Toutes <em>{channels.length}</em>
        </button>
        {categories.slice(0, 18).map((c) => (
          <button key={c.name} className={`chip ${cat === c.name ? 'is-on' : ''}`} onClick={() => setCat(cat === c.name ? '' : c.name)} title={`${c.count} chaînes`}>
            {c.name} <em>{c.count}</em>
          </button>
        ))}
      </div>

      {loading && <div className="catalog-loading"><Loader2 size={18} className="spin" /> Chargement du catalogue TV…</div>}

      {error && (
        <div className="notice">
          <AlertTriangle size={16} />
          <p>Le catalogue Fluxora ne répond pas.</p>
          <button className="btn btn-ghost" onClick={() => load()}><RefreshCw size={15} /> Réessayer</button>
        </div>
      )}

      {!loading && !error && (
        <>
          {favSet.length > 0 && (
            <section className="row-section tv-favorites">
              <div className="row-head">
                <div>
                  <span className="section-eyebrow"><Star size={11} fill="currentColor" /> Votre sélection</span>
                  <h2 className="section-title">Chaînes favorites</h2>
                </div>
              </div>
              <div className="channel-grid">
                {favSet.map((c) => <ChannelCard key={c.slug} channel={c} />)}
              </div>
            </section>
          )}

          {sorted.length === 0 && <p className="empty">Aucune chaîne ne correspond à « {q} ».</p>}

          {q.trim() || cat ? (
            sorted.length > 0 && (
              <section className="row-section">
                <div className="row-head">
                  <h2 className="section-title">{cat || `Résultats · ${q.trim()}`}</h2>
                  <span className="row-count">{sorted.length.toLocaleString('fr-FR')} chaînes</span>
                </div>
                <div className="channel-grid">
                  {sorted.map((c) => <ChannelCard key={c.slug} channel={c} />)}
                </div>
              </section>
            )
          ) : mode === 'grid' ? (
            <section className="row-section">
              <div className="row-head"><h2 className="section-title">Toutes les chaînes</h2><span className="row-count">{sorted.length} résultats</span></div>
              <div className="channel-grid">
                {sorted.slice(0, 180).map((c) => <ChannelCard key={c.slug} channel={c} />)}
              </div>
              {sorted.length > 180 && <p className="empty">Affichage des 180 premières — affinez par thème ou par recherche.</p>}
            </section>
          ) : (
            <>
              {byBucket.map(([name, list]) => (
                <Rail key={name} title={name} hint={`${list.length} chaînes`} channels={list.slice(0, 18)} />
              ))}
              <div className="tv-foot-cta">
                <Radio size={16} />
                <span>{sorted.length.toLocaleString('fr-FR')} chaînes au total</span>
                <button className="btn btn-mini" onClick={() => setMode('grid')}>Voir la mosaïque complète</button>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
