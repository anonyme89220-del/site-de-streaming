import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Radio, Loader2, Star, Shuffle } from 'lucide-react';
import Player from '../components/Player';
import ChannelLogo from '../components/ChannelLogo';
import { getAllChannels } from '../lib/fluxora';
import { useLibrary } from '../context/LibraryContext';

export default function TVWatch() {
  const { slug } = useParams();
  const [channels, setChannels] = useState([]);
  const [ready, setReady] = useState(false);
  const navigate = useNavigate();
  const { isChannelFav, toggleChannel } = useLibrary();

  useEffect(() => {
    let alive = true;
    getAllChannels()
      .then((list) => alive && setChannels(list))
      .catch(() => {})
      .finally(() => alive && setReady(true));
    return () => { alive = false; };
  }, []);

  // même pays / catégorie d'abord : c'est ce qu'un téléspectateur zappe
  const lineup = useMemo(() => {
    const cur = channels.find((c) => c.slug === slug);
    if (!cur) return channels.slice(0, 20);
    const same = channels.filter((c) => c.slug !== slug && c.category === cur.category);
    const others = channels.filter((c) => c.slug !== slug && c.category !== cur.category);
    return [cur, ...same.slice(0, 14), ...others.slice(0, 10)];
  }, [channels, slug]);

  const index = channels.findIndex((c) => c.slug === slug);
  const current = index >= 0 ? channels[index] : null;
  const fav = current ? isChannelFav(current.slug) : false;

  const zap = (dir) => {
    const li = lineup.findIndex((c) => c.slug === slug);
    const next = lineup[li + dir];
    if (next) navigate(`/tv/watch/${next.slug}`);
  };
  const li = lineup.findIndex((c) => c.slug === slug);

  return (
    <div className="page tv-watch-page">
      <div className="watch-top">
        <button className="btn btn-icon back" onClick={() => navigate(-1)} aria-label="Retour"><ChevronLeft size={18} /></button>
        {current && <ChannelLogo channel={current} size="lg" />}
        <div className="watch-title">
          <span className="section-eyebrow"><span className="live-inline" /> {current?.category || 'TV'}{current?.country ? ` · ${current.country}` : ''}</span>
          <h1>{current?.name || 'Chaîne TV'}</h1>
        </div>
        <div className="watch-tools">
          {current && (
            <button className={`btn btn-mini ${fav ? 'is-on' : ''}`} onClick={() => toggleChannel(current)}>
              <Star size={14} fill={fav ? 'currentColor' : 'none'} /> {fav ? 'Favorite' : 'Mettre en favorite'}
            </button>
          )}
          <Link className="btn btn-mini" to="/tv"><Radio size={14} /> Guide des chaînes</Link>
        </div>
      </div>

      <Player mode="tv" slug={slug} title={current?.name || 'Chaîne TV'} />

      <div className="episode-nav">
        <button className="btn btn-ghost" disabled={li <= 0} onClick={() => zap(-1)}><ChevronLeft size={15} /> Zapper vers la précédente</button>
        <span>{li >= 0 ? `${li + 1} / ${lineup.length}` : '—'}</span>
        <button className="btn btn-ghost" disabled={li < 0 || li >= lineup.length - 1} onClick={() => zap(1)}>Zapper vers la suivante <ChevronRight size={15} /></button>
        <button
          className="btn btn-mini"
          onClick={() => lineup.length > 1 && navigate(`/tv/watch/${lineup[Math.floor(Math.random() * lineup.length)].slug}`)}
        >
          <Shuffle size={14} /> Aléatoire
        </button>
      </div>

      <section className="row-section">
        <div className="row-head">
          <div>
            <span className="section-eyebrow">Dans la même catégorie</span>
            <h2 className="section-title">Ça continue tout de suite</h2>
          </div>
          {!ready && <span className="catalog-loading"><Loader2 size={16} className="spin" /></span>}
        </div>
        <div className="channel-rail">
          {lineup.filter((c) => c.slug !== slug).map((c) => (
            <Link key={c.slug} to={`/tv/watch/${c.slug}`} className="ch-chip">
              <ChannelLogo channel={c} size="sm" />
              <span>{c.name}</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
