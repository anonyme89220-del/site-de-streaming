import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flame, Clock, Film, Tv, Sparkles, Clapperboard, RefreshCw } from 'lucide-react';
import Hero from '../components/Hero';
import MediaRow from '../components/MediaRow';
import ChannelCard from '../components/ChannelCard';
import { useLibrary } from '../context/LibraryContext';
import { getTrending, getNowPlaying, getPopularMovies, getPopularTV, getTopRated, getGenres } from '../lib/tmdb';
import { getAllChannels } from '../lib/fluxora';

export default function Home() {
  const [trending, setTrending] = useState([]);
  const [nowPlaying, setNowPlaying] = useState([]);
  const [movies, setMovies] = useState([]);
  const [series, setSeries] = useState([]);
  const [best, setBest] = useState([]);
  const [genres, setGenres] = useState({ movie: [], tv: [] });
  const [channels, setChannels] = useState([]);
  const [error, setError] = useState(false);
  const [reload, setReload] = useState(0);
  const { progress, favChannels } = useLibrary();

  useEffect(() => {
    let alive = true;
    setError(false);
    (async () => {
      try {
        const [t, np, mv, tv, g, ch] = await Promise.all([
          getTrending('week'),
          getNowPlaying(),
          getPopularMovies(),
          getPopularTV(),
          getGenres(),
          getAllChannels({ force: reload > 0 }),
        ]);
        if (!alive) return;
        setTrending((t.results || []).filter((r) => r.backdrop_path && (r.media_type === 'movie' || r.media_type === 'tv')).slice(0, 7));
        setNowPlaying(np.results || []);
        setMovies(mv.results || []);
        setSeries(tv.results || []);
        setGenres(g);
        setChannels(ch);
        getTopRated('movie', 1).then((d) => alive && setBest(d.results || [])).catch(() => {});
      } catch {
        if (alive) setError(true);
      }
    })();
    return () => { alive = false; };
  }, [reload]);

  const ranked = useMemo(() => trending.slice(0, 10), [trending]);
  const picks = useMemo(() => {
    const wanted = ['tf1-fhd-b', 'france-2-hd-b', 'm6-fhd-b', 'arte-fhd-s', 'canal-fhd-b', 'france-3-hd-b', 'w9-hd-b', 'c8-hd-b', 'bein-sports-1-fhd-b', 'rmc-sport-1-fhd-b', 'euronews', 'france-5-c'];
    const bySlug = new Map(channels.map((c) => [c.slug, c]));
    const head = wanted.map((s) => bySlug.get(s)).filter(Boolean);
    const favs = favChannels.map((f) => bySlug.get(f.slug)).filter(Boolean);
    return [...favs, ...head].filter((c, i, arr) => arr.findIndex((x) => x.slug === c.slug) === i).slice(0, 10);
  }, [channels, favChannels]);

  return (
    <div className="page home-page">
      <Hero slides={trending} genres={genres} />

      {error && (
        <div className="notice">
          <p>Le catalogue distant ne répond pas.</p>
          <button className="btn btn-mini" onClick={() => setReload((r) => r + 1)}><RefreshCw size={14} /> Réessayer</button>
        </div>
      )}

      <div id="rows" className="rows-stack">
        {progress.length > 0 && (
          <MediaRow title="Reprendre" subtitle="Votre session" items={progress.map((p) => ({ id: p.id, title: p.title, poster_path: p.poster_path, media_type: p.type }))} />
        )}

        <MediaRow title="Tendances cette semaine" subtitle="En ce moment" items={ranked} ranked />
        <MediaRow title="Dernières sorties" subtitle="Fraîchement arrivés" items={nowPlaying} type="movie" viewAll="/films?sort=recent" />

        <section className="quick-links">
          {[
            { to: '/films', icon: Film, label: 'Films', hint: 'Catalogue complet' },
            { to: '/series', icon: Clapperboard, label: 'Séries', hint: 'Saisons & épisodes' },
            { to: '/tv', icon: Tv, label: 'TV en direct', hint: `${channels.length || 999} chaînes` },
            { to: '/sagas', icon: Sparkles, label: 'Sagas', hint: 'Collections iconiques' },
          ].map(({ to, icon: Icon, label, hint }) => (
            <Link key={to} to={to} className="quick-card">
              <Icon size={20} />
              <div><strong>{label}</strong><span>{hint}</span></div>
              <Flame size={16} className="quick-spark" />
            </Link>
          ))}
        </section>

        <MediaRow title="Films populaires" items={movies} type="movie" viewAll="/films" />

        {picks.length > 0 && (
          <section className="row-section">
            <div className="row-head">
              <div>
                <span className="section-eyebrow"><span className="live-inline" /><Clock size={11} /> En direct maintenant</span>
                <h2 className="section-title">Chaînes TV</h2>
              </div>
              <Link to="/tv" className="text-link">Toutes les chaînes</Link>
            </div>
            <div className="channel-rail">
              {picks.map((c) => <ChannelCard key={c.slug} channel={c} />)}
            </div>
          </section>
        )}

        <MediaRow title="Séries suivies" items={series} type="tv" viewAll="/series" />
        <MediaRow title="Les mieux notés" subtitle="Tous temps" items={best} type="movie" viewAll="/films?sort=note" />
      </div>
    </div>
  );
}
