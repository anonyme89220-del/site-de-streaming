import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flame, Clock, Film, Tv, Sparkles, Clapperboard } from 'lucide-react';
import Hero from '../components/Hero';
import MediaRow from '../components/MediaRow';
import ChannelCard from '../components/ChannelCard';
import { useLibrary } from '../context/LibraryContext';
import { getTrending, getNowPlaying, getPopularMovies, getPopularTV, getGenres } from '../lib/tmdb';
import { getAllChannels } from '../lib/fluxora';
import { getCelyntorRail } from '../lib/celyntor';

export default function Home() {
  const [trending, setTrending] = useState([]);
  const [nowPlaying, setNowPlaying] = useState([]);
  const [movies, setMovies] = useState([]);
  const [series, setSeries] = useState([]);
  const [genres, setGenres] = useState({ movie: [], tv: [] });
  const [channels, setChannels] = useState([]);
  const [networkRail, setNetworkRail] = useState(null);
  const [error, setError] = useState(false);
  const { progress } = useLibrary();

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [t, np, mv, tv, g, ch, rail] = await Promise.all([
          getTrending('week'),
          getNowPlaying(),
          getPopularMovies(),
          getPopularTV(),
          getGenres(),
          getAllChannels().catch(() => []),
          getCelyntorRail().catch(() => null),
        ]);
        if (!alive) return;
        setTrending((t.results || []).filter((r) => r.backdrop_path && (r.media_type === 'movie' || r.media_type === 'tv')).slice(0, 7));
        setNowPlaying(np.results || []);
        setMovies(mv.results || []);
        setSeries(tv.results || []);
        setGenres(g);
        setChannels(ch);
        setNetworkRail(rail);
      } catch {
        if (alive) setError(true);
      }
    })();
    return () => { alive = false; };
  }, []);

  const ranked = useMemo(() => trending.slice(0, 10), [trending]);
  const spotlight = useMemo(
    () => channels.filter((c) => /^FR/i.test(c.country || '') || /FRANCE|TF1|ARTE|M6|CANAL/i.test(c.name)).slice(0, 10),
    [channels]
  );

  return (
    <div className="page home-page">
      <Hero slides={trending} genres={genres} />

      {error && (
        <div className="notice">
          <p>Le catalogue distant est momentanément indisponible. Réessayez dans quelques instants.</p>
        </div>
      )}

      {progress.length > 0 && (
        <MediaRow
          title="Reprendre"
          subtitle="Votre session"
          items={progress.map((p) => ({ id: p.id, title: p.title, poster_path: p.poster_path, media_type: p.type }))}
        />
      )}

      <div id="rows" className="rows-stack">
        <MediaRow title="Tendances cette semaine" subtitle="En ce moment" items={ranked} ranked />
        <MediaRow title="Dernières sorties" subtitle="Fraîchement arrivés" items={nowPlaying} type="movie" viewAll="/films?sort=recent" />
        <MediaRow title="Films populaires" items={movies} type="movie" viewAll="/films" />
        <MediaRow title="Séries suivies" items={series} type="tv" viewAll="/series" />

        <section className="quick-links">
          {[
            { to: '/films', icon: Film, label: 'Films', hint: 'Catalogue complet' },
            { to: '/series', icon: Clapperboard, label: 'Séries', hint: 'Saisons & épisodes' },
            { to: '/tv', icon: Tv, label: 'TV en direct', hint: `${channels.length || '999'}+ chaînes` },
            { to: '/sagas', icon: Sparkles, label: 'Sagas', hint: 'Collections iconic' },
          ].map(({ to, icon: Icon, label, hint }) => (
            <Link key={to} to={to} className="quick-card">
              <Icon size={20} />
              <div>
                <strong>{label}</strong>
                <span>{hint}</span>
              </div>
              <Flame size={16} className="quick-spark" />
            </Link>
          ))}
        </section>

        {networkRail && (
          <MediaRow title={networkRail.title} subtitle="Réseau créateurs" items={networkRail.items} />
        )}

        {spotlight.length > 0 && (
          <section className="row-section">
            <div className="row-head">
              <div>
                <span className="section-eyebrow"><Clock size={12} /> En direct maintenant</span>
                <h2 className="section-title">Chaînes TV</h2>
              </div>
              <Link to="/tv" className="text-link">Toutes les chaînes</Link>
            </div>
            <div className="channel-grid compact">
              {spotlight.map((c) => <ChannelCard key={c.slug} channel={c} />)}
            </div>
          </section>
        )}

      </div>
    </div>
  );
}
