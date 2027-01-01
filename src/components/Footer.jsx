import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <span className="brand-name">ORION</span>
          <p>Une expérience cinématographique épurée. Films, séries, sagas et télévision en direct.</p>
        </div>
        <div className="footer-links">
          <Link to="/films">Films</Link>
          <Link to="/series">Séries</Link>
          <Link to="/tv">TV en direct</Link>
          <Link to="/sagas">Sagas</Link>
          <Link to="/ma-liste">Ma liste</Link>
          <Link to="/galerie">Galerie</Link>
        </div>
      </div>
      <div className="footer-bottom">
        <span>Catalogue & métadonnées : <a href="https://www.themoviedb.org/" target="_blank" rel="noreferrer">TMDB</a>. Ce produit utilise l'API TMDB mais n'est ni approuvé ni certifié par TMDB.</span>
        <span>Lecteur vidéo fourni par <a href="https://fluxora.sbs/" target="_blank" rel="noreferrer">Fluxora</a>. ORION n'héberge aucun fichier vidéo.</span>
      </div>
    </footer>
  );
}
