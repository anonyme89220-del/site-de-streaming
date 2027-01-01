import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import Hero from '../components/Hero';
import MediaRow from '../components/MediaRow';
import MoodRow from '../components/MoodRow';
import SurpriseBand from '../components/SurpriseBand';
import GalleryStrip from '../components/GalleryStrip';
import ResumeRow from '../components/ResumeRow';
import PlatformRail from '../components/PlatformRail';
import ChannelRail from '../components/ChannelRail';
import { useLibrary } from '../context/LibraryContext';
import { typeOf } from '../lib/tmdb';
import { getTrending, getNowPlaying, getPopularMovies, getPopularTV, getTopRated, getGenres, getDetails, getClips } from '../lib/tmdb';
import { FEATURED } from '../config';
import { getAllChannels } from '../lib/fluxora';

export default function Home() {
  const [trending, setTrending] = useState([]);
  const [nowPlaying, setNowPlaying] = useState([]);
  const [movies, setMovies] = useState([]);
  const [series, setSeries] = useState([]);
  const [best, setBest] = useState([]);
  const [genres, setGenres] = useState({ movie: [], tv: [] });
  const [channels, setChannels] = useState([]);
  const [featured, setFeatured] = useState([]);
  const [clips, setClips] = useState([]);
  const [error, setError] = useState(false);
  const [reload, setReload] = useState(0);
  const { progress, favChannels } = useLibrary();

  useEffect(() => {
    let alive = true;
    setError(false);
    (async () => {
      try {
        const [t, np, mv, tv, g] = await Promise.all([
          getTrending('week'),
          getNowPlaying(),
          getPopularMovies(),
          getPopularTV(),
          getGenres(),
        ]);
        if (!alive) return;
        setTrending((t.results || []).filter((r) => r.backdrop_path && (r.media_type === 'movie' || r.media_type === 'tv')).slice(0, 7));
        setNowPlaying(np.results || []);
        setMovies(mv.results || []);
        setSeries(tv.results || []);
        setGenres(g);

        // « À la une » : les titres imposés passent devant les tendances.
        const heads = await Promise.all(FEATURED.map((f) => getDetails(f.type, f.id).catch(() => null)));
        if (alive) setFeatured(heads.filter(Boolean).map((d, i) => ({
            ...d,
            media_type: FEATURED[i]?.type || d.media_type || 'movie',
            label: FEATURED[i]?.label,
          })));
        // le catalogue TV (10 pages) ne doit pas retarder l'affichage du héro
        getTopRated('movie', 1).then((d) => alive && setBest(d.results || [])).catch(() => {});
        getAllChannels({ force: reload > 0 }).then((ch) => { if (alive) setChannels(ch); }).catch(() => {});
        // Les extraits demandent 14 requêtes vidéos : après l'affichage, jamais avant.
        getClips([...(t.results || []), ...(mv.results || [])], 10)
          .then((c) => { if (alive) setClips(c); })
          .catch(() => {});
      } catch {
        if (alive) setError(true);
      }
    })();
    return () => { alive = false; };
  }, [reload]);

  const hero = useMemo(() => {
    const seen = new Set();
    return [...featured, ...trending].filter((x) => {
      const k = `${typeOf(x)}-${x.id}`;
      if (seen.has(k) || !x.backdrop_path) return false;
      seen.add(k);
      return true;
    }).slice(0, 8);
  }, [featured, trending]);
  const ranked = useMemo(() => trending.slice(0, 10), [trending]);
  // Vivier d'illustrations pour « Selon ton humeur » : tout est déjà téléchargé,
  // la rangée ne déclenche donc aucun appel supplémentaire.
  const poolsHumeur = useMemo(() => [...trending, ...nowPlaying, ...movies, ...series, ...best].filter(Boolean),
    [trending, nowPlaying, movies, series, best]);
  const picks = useMemo(() => {
    const wanted = ['tf1-fhd-b', 'france-2-hd-b', 'm6-fhd-b', 'arte-fhd-s', 'canal-fhd-b', 'france-3-hd-b', 'w9-hd-b', 'c8-hd-b', 'bein-sports-1-fhd-b', 'rmc-sport-1-fhd-b', 'euronews', 'france-5-c'];
    const bySlug = new Map(channels.map((c) => [c.slug, c]));
    const head = wanted.map((s) => bySlug.get(s)).filter(Boolean);
    const favs = favChannels.map((f) => bySlug.get(f.slug)).filter(Boolean);
    return [...favs, ...head].filter((c, i, arr) => arr.findIndex((x) => x.slug === c.slug) === i).slice(0, 10);
  }, [channels, favChannels]);

  return (
    <div className="page home-page">
      <Hero slides={hero} genres={genres} />

      {error && (
        <div className="notice">
          <p>Le catalogue distant ne répond pas.</p>
          <button className="btn btn-mini" onClick={() => setReload((r) => r + 1)}><RefreshCw size={14} /> Réessayer</button>
        </div>
      )}

      <div id="rows" className="rows-stack">
        {/* La reprise passe en premier et mène au bon épisode, barre de
            progression comprise : « Reprendre » doit reprendre, pas ouvrir une fiche. */}
        <ResumeRow entries={progress} />

        <PlatformRail />

        <MoodRow pool={poolsHumeur} />

        <GalleryStrip />

        <MediaRow title="Top 10 du jour" subtitle="Les plus vus en 24 h" items={ranked} ranked />
        <MediaRow title="Dernières sorties" subtitle="Fraîchement arrivés" items={nowPlaying} type="movie" viewAll="/films?sort=recent" />

        <section className="genre-strip" aria-label="Par genre">
          <span className="genre-strip-label">Par ambiance</span>
          {(genres.movie || []).slice(0, 10).map((g) => (
            <Link key={g.id} to={`/films?genre=${g.id}`} className="genre-chip">{g.name}</Link>
          ))}
        </section>

        {clips.length > 0 && (
          <MediaRow
            title="Extraits du moment"
            subtitle="Bandes-annonces"
            items={clips}
            viewAll="/extraits"
            actions={<Link to="/extraits" className="text-link">Tout parcourir</Link>}
          />
        )}

        <MediaRow title="Films populaires" items={movies} type="movie" viewAll="/films" />

        <ChannelRail
          channels={picks}
          title="Chaînes TV"
          hint="En direct maintenant"
          actions={<Link to="/tv" className="text-link">Toutes les chaînes</Link>}
        />

        <MediaRow title="Séries suivies" items={series} type="tv" viewAll="/series" />
        <MediaRow title="Les mieux notés" subtitle="Tous temps" items={best} type="movie" viewAll="/films?sort=note" />

        <SurpriseBand pool={[...ranked, ...movies, ...best, ...series].filter(Boolean)} />
      </div>
    </div>
  );
}
