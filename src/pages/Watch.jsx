import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Heart, CheckCheck, ListVideo, ShieldQuestion, Clock4 } from 'lucide-react';
import Player from '../components/Player';
import MediaCard from '../components/MediaCard';
import { useLibrary } from '../context/LibraryContext';
import { tmdb, titleOf } from '../lib/tmdb';
import { checkAvailability } from '../lib/fluxora';

export default function Watch() {
  const { type = 'movie', id } = useParams();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [related, setRelated] = useState([]);
  const [avail, setAvail] = useState(null);
  const navigate = useNavigate();
  const { lang, setLang, isFavorite, toggleFavorite, noteProgress, progress } = useLibrary();
  // La fonction du contexte change à chaque rendu : on la garde dans une
  // référence pour que l'intervalle ci-dessous ne se remonte pas sans arrêt.
  const noteRef = useRef(noteProgress);
  useEffect(() => { noteRef.current = noteProgress; }, [noteProgress]);

  const season = Number(params.get('season') || 1);
  const episode = Number(params.get('episode') || 1);

  useEffect(() => {
    let alive = true;
    tmdb(`/${type}/${id}`, { append_to_response: 'recommendations,similar' })
      .then((d) => {
        if (!alive) return;
        setData(d);
        setRelated([...(d.recommendations?.results || []), ...(d.similar?.results || [])]
          .filter((r, i, arr) => r.poster_path && arr.findIndex((x) => x.id === r.id) === i)
          .slice(0, 14));
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [type, id]);

  // Disponibilités vérifiées : null = inconnu (jamais bloquant, jamais masqué).
  useEffect(() => {
    let alive = true;
    setAvail(null);
    checkAvailability({ tmdb: id, type, season, episode }).then((d) => alive && setAvail(d));
    return () => { alive = false; };
  }, [id, type, season, episode]);

  // Mémorise la position de lecture. « Reprendre » doit ramener à l'endroit où
  // l'on s'est arrêté, pas à la dernière fiche ouverte : on compte le temps passé
  // devant le lecteur, onglet visible uniquement (pas de minutes inventées).
  useEffect(() => {
    if (!data) return undefined;
    const entree = {
      type,
      id: Number(id),
      title: titleOf(data),
      poster_path: data.poster_path,
      season,
      episode,
      // Durée de référence : runtime du film, ou durée type d'épisode de la série.
      duration: type === 'tv' ? (data.episode_run_time?.[0] || 0) : (data.runtime || 0),
    };
    noteRef.current(entree, 0);   // la carte apparaît dès l'ouverture
    // Point d'étanchage toutes les 20 s : assez fin pour une reprise juste,
    // assez rare pour qu'une session d'une heure n'écrive que 180 fois.
    const PAS = 20000;
    const t = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      noteRef.current(entree, PAS / 1000);
    }, PAS);
    return () => clearInterval(t);
  }, [data, type, id, season, episode]);

  const dejaVu = progress.find((x) => x.type === type && x.id === Number(id)
    && (x.season || 0) === season && (x.episode || 0) === episode);
  const minutesVues = dejaVu ? Math.floor((dejaVu.seconds || 0) / 60) : 0;

  const changeEpisode = (dir) => {
    if (type !== 'tv' || !data) return;
    const s = (data.seasons || []).find((x) => x.season_number === season);
    const total = s?.episode_count || 0;
    let next = episode + dir;
    let nextSeason = season;
    if (next < 1) {
      const prev = (data.seasons || []).find((x) => x.season_number === season - 1);
      if (!prev) return;
      nextSeason = season - 1;
      next = prev.episode_count || 1;
    } else if (total && next > total) {
      const nextS = (data.seasons || []).find((x) => x.season_number === season + 1);
      if (!nextS) return;
      nextSeason = season + 1;
      next = 1;
    }
    const p = new URLSearchParams(params);
    p.set('season', String(nextSeason));
    p.set('episode', String(next));
    setParams(p);
  };

  const canPrev = type === 'tv' && (season > 1 || episode > 1);
  const canNext = useMemo(() => {
    if (type !== 'tv' || !data) return false;
    const s = (data.seasons || []).find((x) => x.season_number === season);
    if (!s) return false;
    return episode < (s.episode_count || 1) || (data.seasons || []).some((x) => x.season_number === season + 1);
  }, [type, data, season, episode]);

  const fav = data ? isFavorite(type, Number(id)) : false;

  return (
    <div className="page watch-page">
      <div className="watch-top">
        <button className="btn btn-icon back" onClick={() => navigate(-1)} aria-label="Retour"><ChevronLeft size={18} /></button>
        <div className="watch-title">
          <span className="section-eyebrow">{type === 'tv' ? `Saison ${season} · Épisode ${episode}` : 'Film · Lecture'}</span>
          <h1>{data ? titleOf(data) : 'Chargement…'}</h1>
        </div>
        <div className="watch-tools">
          <span className="avail-badges" title="Disponibilités vérifiées par Fluxora">
            <span className={`avail ${avail?.vf === true ? 'yes' : avail?.vf === false ? 'no' : ''}`}>VF</span>
            <span className={`avail ${avail?.vo === true ? 'yes' : avail?.vo === false ? 'no' : ''}`}>VO</span>
          </span>
          <div className="lang-switch" role="group" aria-label="Version">
            <button className={lang === 'vf' ? 'is-on' : ''} onClick={() => setLang('vf')}>VF</button>
            <button className={lang === 'vo' ? 'is-on' : ''} onClick={() => setLang('vo')}>VO</button>
          </div>
          {data && (
            <button className={`btn btn-mini ${fav ? 'is-on' : ''}`} onClick={() => toggleFavorite(data, type)}>
              {fav ? <CheckCheck size={14} /> : <Heart size={14} />} {fav ? 'Dans ma liste' : 'Ma liste'}
            </button>
          )}
          {type === 'tv' && data && (
            <Link className="btn btn-mini" to={`/title/tv/${id}?season=${season}&episode=${episode}`}>
              <ListVideo size={14} /> Tous les épisodes
            </Link>
          )}
        </div>
      </div>

      <Player mode="vod" tmdb={id} type={type} season={season} episode={episode} lang={lang} title={data ? titleOf(data) : 'Lecteur'} />

      {type === 'tv' && (
        <div className="episode-nav">
          <button className="btn btn-ghost" disabled={!canPrev} onClick={() => changeEpisode(-1)}><ChevronLeft size={15} /> Épisode précédent</button>
          <span>{data ? titleOf(data) : ''} — S{season}E{episode}</span>
          <button className="btn btn-ghost" disabled={!canNext} onClick={() => changeEpisode(1)}>Épisode suivant <ChevronRight size={15} /></button>
        </div>
      )}

      <div className="watch-hint">
        <ShieldQuestion size={14} />
        <span>Si rien ne se lance, changez de source dans le lecteur (S1 → S3, S4 manuelle) ou basculez en VO.</span>
        {minutesVues > 0 && (
          <span className="watch-position"><Clock4 size={13} /> {minutesVues} min vues · reprise depuis le début de cet épisode</span>
        )}
      </div>

      {related.length > 0 && (
        <section className="row-section">
          <div className="row-head"><h2 className="section-title">À suivre ensuite</h2></div>
          <div className="media-rail">
            {related.map((item, i) => <MediaCard key={`${item.id}-${i}`} item={{ ...item, media_type: type }} type={type} />)}
          </div>
        </section>
      )}

    </div>
  );
}
