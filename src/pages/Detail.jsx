import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Play, Plus, Check, Star, Clock, Calendar, Globe2, ChevronDown,
  Users, Clapperboard, Tv, Loader2, Heart, Share2, CheckCheck,
} from 'lucide-react';
import MediaCard from '../components/MediaCard';
import { useLibrary } from '../context/LibraryContext';
import { tmdb, img, backdrop, titleOf, ratingOf, runtimeOf } from '../lib/tmdb';
import { zenixUrl } from '../lib/fluxora';

export default function Detail() {
  const { type = 'movie', id } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [seasons, setSeasons] = useState(null);
  const [error, setError] = useState(false);
  const [tab, setTab] = useState(type === 'tv' ? 'episodes' : 'overview');
  const [copied, setCopied] = useState(false);
  const { isFavorite, toggleFavorite, lang, setLang, saveProgress } = useLibrary();

  const seasonParam = Number(params.get('season') || (data?.seasons?.find((s) => s.season_number > 0)?.season_number ?? 1));
  const episodeParam = Number(params.get('episode') || 1);

  useEffect(() => {
    let alive = true;
    setData(null);
    setSeasons(null);
    setError(false);
    setTab(type === 'tv' ? 'episodes' : 'overview');
    tmdb(`/${type}/${id}`, { append_to_response: 'credits,similar,recommendations,videos,images' })
      .then((d) => alive && setData(d))
      .catch(() => alive && setError(true));
    return () => { alive = false; };
  }, [type, id]);

  useEffect(() => {
    if (type !== 'tv' || !data?.seasons) return undefined;
    const season = data.seasons.find((s) => s.season_number === seasonParam) || data.seasons[0];
    if (!season) return undefined;
    let alive = true;
    tmdb(`/tv/${id}/season/${season.season_number}`)
      .then((d) => alive && setSeasons(d))
      .catch(() => alive && setSeasons(null));
    return () => { alive = false; };
  }, [type, id, seasonParam, data]);

  const setEpisode = (n) => {
    const next = new URLSearchParams(params);
    next.set('episode', String(n));
    setParams(next, { replace: true });
  };

  const seasonEpisodes = seasons?.episodes || [];
  const episode = seasonEpisodes.find((e) => e.episode_number === episodeParam) || seasonEpisodes[0];

  const watchHref = useMemo(() => {
    if (!data) return `/watch/${type}/${id}`;
    return type === 'tv'
      ? `/watch/${type}/${id}?season=${seasonParam}&episode=${episodeParam}`
      : `/watch/${type}/${id}`;
  }, [data, type, id, seasonParam, episodeParam]);

  if (error) {
    return (
      <div className="page center-note">
        <p>Impossible de charger cette fiche.</p>
        <Link className="btn btn-ghost" to="/">Retour à l’accueil</Link>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="page center-note">
        <Loader2 size={22} className="spin" />
      </div>
    );
  }

  const title = titleOf(data);
  const bg = backdrop(data.backdrop_path || data.poster_path, 'w1920');
  const poster = img(data.poster_path, 'w342');
  const rating = ratingOf(data);
  const year = (data.release_date || data.first_air_date || '').slice(0, 4);
  const fav = isFavorite(type, Number(id));
  const cast = (data.credits?.cast || []).slice(0, 14);
  const director = type === 'movie' ? (data.credits?.crew || []).find((c) => c.job === 'Director') : null;
  const creators = type === 'tv' ? data.created_by || [] : [];
  const similar = (data.similar?.results || []).filter((s) => s.poster_path).slice(0, 12);
  const recommendations = (data.recommendations?.results || []).filter((s) => s.poster_path).slice(0, 12);
  const trailer = (data.videos?.results || []).find((v) => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser'));
  const tvSeasons = (data.seasons || []).filter((s) => s.season_number > 0);
  const shareUrl = typeof window !== 'undefined' ? window.location.href : '';

  const startWatch = () => {
    if (type === 'movie') saveProgress({ type, id: Number(id), title, poster_path: data.poster_path, episode: 0, season: 0 });
    navigate(watchHref);
  };

  return (
    <div className="page detail-page">
      <div className="detail-backdrop">
        {bg && <img src={bg} alt="" />}
        <div className="detail-scrim" />
      </div>

      <div className="detail-head">
        <div className="detail-poster">
          {poster ? <img src={poster} alt={title} /> : <div className="card-fallback">{title}</div>}
        </div>
        <div className="detail-info">
          <nav className="crumbs" aria-label="Fil d’Ariane">
            <Link to="/">{type === 'tv' ? 'Séries' : 'Films'}</Link> / <span>{title}</span>
          </nav>
          <h1 className="detail-title">{title}</h1>
          {data.tagline && <p className="detail-tagline">{data.tagline}</p>}
          <div className="hero-facts">
            {rating && <span className="fact rating"><Star size={13} fill="currentColor" />{rating}<em>{(data.vote_count || 0).toLocaleString('fr-FR')} avis</em></span>}
            {year && <span className="fact"><Calendar size={13} /> {year}</span>}
            {data.runtime && <span className="fact"><Clock size={13} /> {runtimeOf(data.runtime)}</span>}
            {type === 'tv' && data.number_of_seasons && (
              <span className="fact"><Clapperboard size={13} /> {data.number_of_seasons} saison{data.number_of_seasons > 1 ? 's' : ''} · {data.number_of_episodes || '—'} ép.</span>
            )}
            {data.original_language && <span className="fact"><Globe2 size={13} /> {data.original_language.toUpperCase()}</span>}
            <span className="badge-vf">{lang === 'vf' ? 'VF' : 'VO'}</span>
          </div>
          <div className="detail-chips">
            {(data.genres || []).map((g) => <Link key={g.id} to={`/${type === 'tv' ? 'series' : 'films'}?genre=${g.id}`} className="chip link">{g.name}</Link>)}
          </div>
          {data.overview && <p className="detail-overview">{data.overview}</p>}
          <div className="detail-actions">
            <button className="btn btn-primary" onClick={startWatch}><Play size={17} fill="currentColor" /> Regarder {type === 'tv' ? `S${seasonParam} · E${episode?.episode_number ?? episodeParam}` : ''}</button>
            <button className={`btn btn-ghost ${fav ? 'is-on' : ''}`} onClick={() => toggleFavorite(data, type)} aria-pressed={fav}>
              {fav ? <CheckCheck size={17} /> : <Heart size={17} />} {fav ? 'Dans ma liste' : 'Ma liste'}
            </button>
            <div className="lang-switch" role="group" aria-label="Version">
              <button className={lang === 'vf' ? 'is-on' : ''} onClick={() => setLang('vf')}>VF</button>
              <button className={lang === 'vo' ? 'is-on' : ''} onClick={() => setLang('vo')}>VO</button>
            </div>
            <button
              className="btn btn-icon"
              title="Copier le lien"
              onClick={() => { navigator.clipboard?.writeText(shareUrl); setCopied(true); setTimeout(() => setCopied(false), 1600); }}
            >
              {copied ? <Check size={16} /> : <Share2 size={16} />}
            </button>
          </div>
        </div>
      </div>

      <div className="detail-tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'overview'} className={tab === 'overview' ? 'is-on' : ''} onClick={() => setTab('overview')}>Aperçu</button>
        {type === 'tv' && (
          <button role="tab" aria-selected={tab === 'episodes'} className={tab === 'episodes' ? 'is-on' : ''} onClick={() => setTab('episodes')}>
            Épisodes <em>{tvSeasons.length}</em>
          </button>
        )}
        <button role="tab" aria-selected={tab === 'cast'} className={tab === 'cast' ? 'is-on' : ''} onClick={() => setTab('cast')}>Distribution</button>
        {trailer && (
          <button role="tab" aria-selected={tab === 'trailer'} className={tab === 'trailer' ? 'is-on' : ''} onClick={() => setTab('trailer')}>Bande-annonce</button>
        )}
      </div>

      {tab === 'overview' && (
        <div className="detail-body">
          <section className="panel">
            <h3 className="panel-title"><Clapperboard size={15} /> Fiche technique</h3>
            <dl className="spec">
              <div><dt>Titre original</dt><dd>{data.original_title || data.original_name || title}</dd></div>
              <div><dt>Statut</dt><dd>{data.status || '—'}</dd></div>
              {data.budget > 0 && <div><dt>Budget</dt><dd>{`$${(data.budget / 1e6).toFixed(0)} M`}</dd></div>}
              {data.revenue > 0 && <div><dt>Recettes</dt><dd>{`$${(data.revenue / 1e6).toFixed(0)} M`}</dd></div>}
              <div><dt>Langue</dt><dd>{data.original_language?.toUpperCase()}</dd></div>
              {type === 'movie' && director && <div><dt>Réalisation</dt><dd>{director.name}</dd></div>}
              {type === 'tv' && creators.length > 0 && <div><dt>Création</dt><dd>{creators.map((c) => c.name).join(', ')}</dd></div>}
              {data.production_companies?.length > 0 && <div><dt>Production</dt><dd>{data.production_companies.slice(0, 4).map((p) => p.name).join(', ')}</dd></div>}
              {data.homepage && <div><dt>Site</dt><dd><a href={data.homepage} target="_blank" rel="noreferrer">{data.homepage.replace(/^https?:\/\//, '').slice(0, 40)}</a></dd></div>}
            </dl>
          </section>

          {trailer && (
            <section className="panel">
              <h3 className="panel-title"><Play size={15} /> Bande-annonce</h3>
              <div className="trailer-frame">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${trailer.key}`}
                  title={`Bande-annonce — ${title}`}
                  allow="accelerometer; autoplay; encrypted-media; picture-in-picture"
                  allowFullScreen
                />
              </div>
            </section>
          )}

          {cast.length > 0 && (
            <section className="panel">
              <h3 className="panel-title"><Users size={15} /> Distribution principale</h3>
              <div className="cast-grid">
                {cast.map((p) => (
                  <div key={p.credit_id} className="cast-card">
                    <div className="cast-face">
                      {img(p.profile_path, 'w185') ? <img src={img(p.profile_path, 'w185')} alt={p.name} loading="lazy" /> : <Users size={18} />}
                    </div>
                    <strong>{p.name}</strong>
                    <span>{p.character}</span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {tab === 'episodes' && type === 'tv' && (
        <div className="episodes-block">
          <div className="season-picker">
            {tvSeasons.map((s) => (
              <button
                key={s.id}
                className={`chip ${seasonParam === s.season_number ? 'is-on' : ''}`}
                onClick={() => { const n = new URLSearchParams(params); n.set('season', String(s.season_number)); n.set('episode', '1'); setParams(n, { replace: true }); }}
              >
                <Clapperboard size={13} /> Saison {s.season_number} <em>{s.episode_count}</em>
              </button>
            ))}
          </div>

          <div className="episode-list">
            {seasons === null && <div className="catalog-loading"><Loader2 size={18} className="spin" /> Épisodes…</div>}
            {seasonEpisodes.map((ep) => {
              const active = ep.episode_number === (episode?.episode_number ?? episodeParam);
              const runtime = ep.runtime ? `${ep.runtime} min` : '';
              const imgEp = img(ep.still_path, 'w300');
              return (
                <article key={ep.id} className={`episode-card ${active ? 'is-active' : ''}`} onClick={() => setEpisode(ep.episode_number)}>
                  <div className="episode-still">
                    {imgEp ? <img src={imgEp} alt="" loading="lazy" /> : <span className="episode-still-fallback"><Tv size={18} /></span>}
                    <span className="episode-num">{String(ep.episode_number).padStart(2, '0')}</span>
                    <button
                      className="episode-play"
                      aria-label={`Lire S${seasonParam}E${ep.episode_number}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        saveProgress({ type, id: Number(id), title, poster_path: data.poster_path, season: seasonParam, episode: ep.episode_number, episodeTitle: ep.name });
                        navigate(`/watch/${type}/${id}?season=${seasonParam}&episode=${ep.episode_number}`);
                      }}
                    >
                      <Play size={16} fill="currentColor" />
                    </button>
                  </div>
                  <div className="episode-body">
                    <div className="episode-meta">
                      <strong>{ep.name || `Épisode ${ep.episode_number}`}</strong>
                      <span>
                        {runtime && <Clock size={12} />} {runtime}
                        {ep.air_date && ` · ${new Date(ep.air_date).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })}`}
                        {ep.vote_average > 0 && <em className="fact rating">{ep.vote_average.toFixed(1)}</em>}
                      </span>
                    </div>
                    {ep.overview && <p>{ep.overview}</p>}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'cast' && (
        <div className="detail-body">
          <section className="panel">
            <h3 className="panel-title"><Users size={15} /> Distribution ({cast.length})</h3>
            <div className="cast-grid">
              {cast.map((p) => (
                <div key={p.credit_id} className="cast-card">
                  <div className="cast-face">
                    {img(p.profile_path, 'w185') ? <img src={img(p.profile_path, 'w185')} alt={p.name} loading="lazy" /> : <Users size={18} />}
                  </div>
                  <strong>{p.name}</strong>
                  <span>{p.character}</span>
                </div>
              ))}
            </div>
          </section>
          {director && (
            <section className="panel">
              <h3 className="panel-title"><Clapperboard size={15} /> Réalisation</h3>
              <p className="panel-text">{director.name} — {director.job}</p>
            </section>
          )}
        </div>
      )}

      {tab === 'trailer' && trailer && (
        <div className="detail-body">
          <section className="panel">
            <h3 className="panel-title"><Play size={15} /> {trailer.name}</h3>
            <div className="trailer-frame">
              <iframe src={`https://www.youtube-nocookie.com/embed/${trailer.key}`} title="Bande-annonce" allow="accelerometer; autoplay; encrypted-media; picture-in-picture" allowFullScreen />
            </div>
          </section>
        </div>
      )}

      {(recommendations.length > 0 || similar.length > 0) && (
        <section className="row-section">
          <div className="row-head">
            <h2 className="section-title">{recommendations.length ? 'Dans le même genre' : 'Titres similaires'}</h2>
          </div>
          <div className="media-rail">
            {(recommendations.length ? recommendations : similar).slice(0, 14).map((item, i) => (
              <MediaCard key={`${item.id}-${i}`} item={{ ...item, media_type: type }} type={type} />
            ))}
          </div>
        </section>
      )}

      <div className="detail-source">
        <span><ChevronDown size={13} /> Lecture disponible via le lecteur Fluxora</span>
        <a href={zenixUrl({ tmdb: id, type, season: seasonParam, episode: episodeParam, lang })} target="_blank" rel="noreferrer">Source directe</a>
      </div>
    </div>
  );
}
