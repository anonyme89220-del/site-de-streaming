import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Radio, Loader2 } from 'lucide-react';
import Player from '../components/Player';
import { getAllChannels } from '../lib/fluxora';

export default function TVWatch() {
  const { slug } = useParams();
  const [channels, setChannels] = useState([]);
  const [ready, setReady] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    let alive = true;
    getAllChannels()
      .then((list) => alive && setChannels(list))
      .catch(() => {})
      .finally(() => alive && setReady(true));
    return () => { alive = false; };
  }, []);

  const index = useMemo(() => channels.findIndex((c) => c.slug === slug), [channels, slug]);
  const current = index >= 0 ? channels[index] : null;
  const neighbours = useMemo(() => {
    if (index < 0) return [];
    const from = Math.max(0, index - 6);
    return channels.slice(from, from + 13);
  }, [channels, index]);

  const go = (dir) => {
    const next = channels[index + dir];
    if (next) navigate(`/tv/watch/${next.slug}`);
  };

  return (
    <div className="page tv-watch-page">
      <div className="watch-top">
        <button className="btn btn-icon back" onClick={() => navigate(-1)} aria-label="Retour"><ChevronLeft size={18} /></button>
        <div className="watch-title">
          <span className="section-eyebrow"><span className="live-inline" /> {current?.category || 'TV'} · {current?.country || 'Direct'}</span>
          <h1>{current?.name || 'Chaîne TV'}</h1>
        </div>
        <div className="watch-tools">
          <Link className="btn btn-mini" to="/tv"><Radio size={14} /> Toutes les chaînes</Link>
        </div>
      </div>

      <Player mode="tv" slug={slug} title={current?.name || 'Chaîne TV'} />

      <div className="episode-nav">
        <button className="btn btn-ghost" disabled={index <= 0} onClick={() => go(-1)}><ChevronLeft size={15} /> Précédente</button>
        <span>{index >= 0 ? `${index + 1} / ${channels.length}` : '—'}</span>
        <button className="btn btn-ghost" disabled={index < 0 || index >= channels.length - 1} onClick={() => go(1)}>Suivante <ChevronRight size={15} /></button>
      </div>

      <section className="row-section">
        <div className="row-head"><h2 className="section-title">Chaînes autour de celle-ci</h2></div>
        {!ready && <div className="catalog-loading"><Loader2 size={18} className="spin" /> Catalogue…</div>}
        <div className="channel-grid compact">
          {neighbours.filter((c) => c.slug !== slug).map((c) => (
            <Link key={c.slug} to={`/tv/watch/${c.slug}`} className={`channel-card mini ${c.slug === slug ? 'is-active' : ''}`}>
              <div className="channel-logo"><img src={c.logo} alt="" loading="lazy" /></div>
              <div className="channel-info">
                <strong className="channel-name">{c.name}</strong>
                <span className="channel-cat">{c.category}</span>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
