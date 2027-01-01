import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Radio, Search, AlertTriangle, RefreshCw } from 'lucide-react';
import ChannelCard from '../components/ChannelCard';
import { getAllChannels, channelCategories, channelLogo } from '../lib/fluxora';

export default function TV() {
  const [channels, setChannels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [cat, setCat] = useState('');
  const [country, setCountry] = useState('');
  const [q, setQ] = useState('');

  const load = () => {
    setLoading(true);
    setError(false);
    getAllChannels({ force: true })
      .then((list) => setChannels(list))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const categories = useMemo(() => channelCategories(channels), [channels]);
  const countries = useMemo(() => {
    const map = new Map();
    channels.forEach((c) => { if (c.country) map.set(c.country, (map.get(c.country) || 0) + 1); });
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);
  }, [channels]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return channels.filter((c) =>
      (!cat || (c.category || 'Autres') === cat) &&
      (!country || c.country === country) &&
      (!needle || c.name.toLowerCase().includes(needle))
    );
  }, [channels, cat, country, q]);

  const featured = filtered.slice(0, 12);
  const rest = filtered.slice(12);

  return (
    <div className="page tv-page">
      <div className="tv-hero-band">
        <div>
          <span className="section-eyebrow"><Radio size={12} /> Direct · {channels.length.toLocaleString('fr-FR')} chaînes</span>
          <h1 className="page-title">TV en direct</h1>
          <p className="page-count">Généralistes, sport, cinéma, information et chaînes internationales — sans inscription.</p>
        </div>
        <div className="tv-search">
          <Search size={17} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher une chaîne (TF1, beIN, Eurosport…)" aria-label="Rechercher une chaîne" />
        </div>
      </div>

      {loading && <div className="catalog-loading"><Loader2 size={18} className="spin" /> Chargement du catalogue TV…</div>}

      {error && (
        <div className="notice">
          <AlertTriangle size={16} />
          <p>Le catalogue Fluxora ne répond pas.</p>
          <button className="btn btn-ghost" onClick={load}><RefreshCw size={15} /> Réessayer</button>
        </div>
      )}

      {!loading && !error && (
        <>
          <div className="filter-bar">
            <span className="filter-label">Pays</span>
            <div className="filter-scroll">
              <button className={`chip ${!country ? 'is-on' : ''}`} onClick={() => setCountry('')}>Monde</button>
              {countries.map(([name, count]) => (
                <button key={name} className={`chip ${country === name ? 'is-on' : ''}`} onClick={() => setCountry(name)} title={`${count} chaînes`}>
                  {name} <em>{count}</em>
                </button>
              ))}
            </div>
          </div>
          <div className="filter-bar secondary">
            <span className="filter-label">Thème</span>
            <div className="filter-scroll">
              <button className={`chip ${!cat ? 'is-on' : ''}`} onClick={() => setCat('')}>Tout</button>
              {categories.slice(0, 24).map((c) => (
                <button key={c.name} className={`chip ${cat === c.name ? 'is-on' : ''}`} onClick={() => setCat(c.name)} title={`${c.count} chaînes`}>
                  {c.name} <em>{c.count}</em>
                </button>
              ))}
            </div>
          </div>

          {featured.length > 0 && (
            <section className="channel-featured">
              <div className="featured-poster">
                <img src={channelLogo(featured[0])} alt={featured[0].name} />
                <div>
                  <span className="live-inline" /> {featured[0].category || 'Chaîne'} · {featured[0].country || 'Direct'}
                  <h3>{featured[0].name}</h3>
                  <Link className="btn btn-primary" to={`/tv/watch/${featured[0].slug}`}>
                    Regarder maintenant
                  </Link>
                </div>
              </div>
              <div className="featured-rail">
                {featured.slice(1).map((c) => <ChannelCard key={c.slug} channel={c} />)}
              </div>
            </section>
          )}

          {filtered.length === 0 && <p className="empty">Aucune chaîne ne correspond à cette recherche.</p>}

          <section className="row-section">
            <div className="row-head">
              <h2 className="section-title">{cat || country || 'Toutes les chaînes'}</h2>
              <span className="row-count">{filtered.length.toLocaleString('fr-FR')} résultats</span>
            </div>
            <div className="channel-grid">
              {rest.map((c) => <ChannelCard key={c.slug} channel={c} />)}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
