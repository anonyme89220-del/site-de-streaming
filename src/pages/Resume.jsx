import { Link } from 'react-router-dom';
import { History, Play, Trash2, Tv } from 'lucide-react';
import ResumeCard, { cleEntree, etatReprise } from '../components/ResumeCard';
import { useLibrary } from '../context/LibraryContext';

/**
 * « Reprendre » : tout ce qui est en cours sur ce profil, avec le temps déjà
 * passé devant chaque épisode et un lien qui remet la lecture au même endroit.
 * Rien ne transite par un serveur, tout est dans cet appareil.
 */
export default function Resume() {
  const { progress, removeProgress, clearProgress } = useLibrary();
  const enCours = progress.filter((p) => !etatReprise(p).fini);
  const finis = progress.filter((p) => etatReprise(p).fini);

  return (
    <div className="page resume-page">
      <div className="page-head">
        <div>
          <span className="section-eyebrow"><History size={12} /> Votre session</span>
          <h1 className="page-title">Reprendre</h1>
          <p className="page-count">
            {progress.length === 0
              ? 'Rien en cours pour l’instant.'
              : `${progress.length} lecture${progress.length > 1 ? 's' : ''} en mémoire · ${enCours.length} à reprendre`}
          </p>
        </div>
        {progress.length > 0 && (
          <button className="btn btn-ghost" type="button" onClick={clearProgress}>
            <Trash2 size={15} /> Tout effacer
          </button>
        )}
      </div>

      {progress.length === 0 ? (
        <div className="empty-state">
          <History size={22} />
          <h2>Votre file de reprise est vide</h2>
          <p>Lancez un film ou un épisode : au bout d’une minute, ORION le garde ici et vous y ramène exactement au même endroit.</p>
          <div className="empty-links">
            <Link className="btn btn-primary" to="/films"><Play size={15} /> Films</Link>
            <Link className="btn btn-ghost" to="/series"><Tv size={15} /> Séries</Link>
          </div>
        </div>
      ) : (
        <>
          {enCours.length > 0 && (
            <section className="row-section">
              <div className="row-head"><h2 className="section-title">En cours de lecture</h2></div>
              <div className="resume-grid">
                {enCours.map((p) => <ResumeCard key={cleEntree(p)} entry={p} onRetirer={(e) => removeProgress(e.type, e.id)} />)}
              </div>
            </section>
          )}
          {finis.length > 0 && (
            <section className="row-section">
              <div className="row-head"><h2 className="section-title">Vus jusqu’au bout</h2></div>
              <div className="resume-grid">
                {finis.map((p) => <ResumeCard key={cleEntree(p)} entry={p} onRetirer={(e) => removeProgress(e.type, e.id)} />)}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
