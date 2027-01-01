import { Link } from 'react-router-dom';
import { Play, X } from 'lucide-react';
import { img } from '../lib/tmdb';

/** Une entrée de « Reprendre » = un type, un titre, un épisode, du temps vu. */
export const cleEntree = (p) => `${p.type}-${p.id}-${p.season || 0}-${p.episode || 0}`;

/** On repart exactement où l'on était : même épisode, même saison. */
export const lienReprise = (p) =>
  `/watch/${p.type}/${p.id}${p.type === 'tv' ? `?season=${p.season || 1}&episode=${p.episode || 1}` : ''}`;

/**
 * État de la reprise, calculé à partir du temps réellement passé devant le
 * lecteur. Sans durée connue, on affiche le temps vu sans promettre de fin.
 */
export function etatReprise(p) {
  const vus = Math.max(0, Number(p.seconds) || 0);
  const total = Number(p.duration) ? Number(p.duration) * 60 : 0;
  const pct = total ? Math.min(100, Math.round((vus / total) * 100)) : null;
  const min = (s) => `${Math.max(1, Math.round(s / 60))} min`;
  return {
    pct,
    vu: vus >= 60 ? `${min(vus)} vues` : 'commencé',
    reste: total && vus < total * 0.92 ? `~${min(total - vus)} restantes` : null,
    fini: !!total && vus >= total * 0.92,
  };
}

export default function ResumeCard({ entry, onRetirer, compact = false }) {
  const p = entry;
  const etat = etatReprise(p);
  const poster = img(p.poster_path, compact ? 'w154' : 'w342');
  const detail = [
    p.type === 'tv' ? `S${p.season || 1} · E${p.episode || 1}` : 'Film',
    etat.fini ? 'terminé' : etat.reste || etat.vu,
  ].filter(Boolean).join(' · ');

  return (
    <article className={`resume-card ${etat.fini ? 'is-done' : ''}`}>
      <Link className="resume-link" to={lienReprise(p)} aria-label={`Reprendre ${p.title}${p.type === 'tv' ? `, saison ${p.season}, épisode ${p.episode}` : ''}`}>
        <span className="resume-img">
          {poster ? <img src={poster} alt="" loading="lazy" decoding="async" width="154" height="231" /> : <span className="card-fallback">{p.title}</span>}
          <span className="resume-play" aria-hidden="true"><Play size={16} fill="currentColor" /></span>
          {etat.pct !== null && (
            <span className="resume-bar" role="img" aria-label={`${etat.pct} % vu`}>
              <i style={{ width: `${etat.pct}%` }} />
            </span>
          )}
        </span>
        <span className="resume-txt">
          <strong>{p.title}</strong>
          <em>{detail}</em>
        </span>
      </Link>
      {!!onRetirer && (
        <button type="button" className="resume-x" onClick={() => onRetirer(p)} aria-label={`Retirer ${p.title} de Reprendre`}>
          <X size={14} />
        </button>
      )}
    </article>
  );
}
