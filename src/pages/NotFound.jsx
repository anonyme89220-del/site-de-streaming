import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="page center-note">
      <Compass size={26} />
      <h1 className="page-title">Page introuvable</h1>
      <p>Ce titre n’est peut-être plus dans le catalogue.</p>
      <Link className="btn btn-primary" to="/">Retour à l’accueil</Link>
    </div>
  );
}
