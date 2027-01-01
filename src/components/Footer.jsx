import { Link } from 'react-router-dom';

const COLONNES = [
  {
    titre: 'Naviguer',
    liens: [
      { to: '/films', label: 'Films' },
      { to: '/series', label: 'Séries' },
      { to: '/sagas', label: 'Sagas' },
      { to: '/tv', label: 'TV en direct' },
      { to: '/recherche', label: 'Rechercher' },
    ],
  },
  {
    titre: 'Votre espace',
    liens: [
      { to: '/profils', label: 'Profils' },
      { to: '/ma-liste', label: 'Ma liste' },
      { to: '/extraits', label: 'Extraits' },
      { to: '/galerie', label: 'Galerie d’avatars' },
      { to: '/maj-galerie', label: 'Ajouter des images' },
    ],
  },
];

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <span className="brand-name">ORION</span>
          <p>Une expérience cinématographique épurée. Films, séries, sagas et télévision en direct, réunis sous une même lumière.</p>
        </div>

        {COLONNES.map((col) => (
          <nav className="footer-col" key={col.titre} aria-label={col.titre}>
            <h3 className="footer-col-titre">{col.titre}</h3>
            <ul>
              {col.liens.map((l) => (
                <li key={l.to}><Link to={l.to}>{l.label}</Link></li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="footer-bottom">
        <span>Catalogue & métadonnées : <a href="https://www.themoviedb.org/" target="_blank" rel="noreferrer">TMDB</a>. Ce produit utilise l'API TMDB mais n'est ni approuvé ni certifié par TMDB.</span>
        <span>Lecteur vidéo fourni par <a href="https://fluxora.sbs/" target="_blank" rel="noreferrer">Fluxora</a>. ORION n'héberge aucun fichier vidéo.</span>
      </div>
    </footer>
  );
}
