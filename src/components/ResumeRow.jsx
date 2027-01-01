import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import ResumeCard, { cleEntree } from './ResumeCard';
import { useLibrary } from '../context/LibraryContext';

/**
 * Rangée « Reprendre » de l'accueil. Chaque carte renvoie sur l'épisode précis
 * où la lecture s'est arrêtée, avec la barre d'avancement.
 */
export default function ResumeRow({ entries = [], max = 12 }) {
  const { removeProgress } = useLibrary();
  if (!entries.length) return null;

  return (
    <section className="row-section yl-resume" aria-label="Reprendre la lecture">
      <div className="rail-head">
        <h2 className="rail-title">Reprendre</h2>
        <Link to="/reprendre" className="text-link">
          Tout reprendre <ArrowRight size={14} />
        </Link>
      </div>
      <ul className="yl-resume-rail">
        {entries.slice(0, max).map((p) => (
          <li key={cleEntree(p)}>
            <ResumeCard entry={p} compact onRetirer={(e) => removeProgress(e.type, e.id)} />
          </li>
        ))}
      </ul>
    </section>
  );
}
