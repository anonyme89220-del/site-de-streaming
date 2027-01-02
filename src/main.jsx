import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import { LibraryProvider } from './context/LibraryContext';
import { ProfilesProvider } from './context/ProfilesContext';
import { assetBase } from './lib/site';
import './styles.css';
import './theme-v2.css';
import './theme-v3.css';
import './theme-fetes.css';
import { installerNavigationTv } from './lib/spatialNav';

/**
 * Le site peut vivre n'importe où : à la racine d'un domaine, sous /<repo>/ sur
 * GitHub Pages, ou dans un dossier posé sur un serveur local — c'est le cas d'une
 * copie téléchargée. `assetBase()` décide du préfixe à partir du chemin réel, sans
 * regarder l'hébergeur.
 *
 * GitHub Pages (et tout hébergement statique sans règle SPA) ne connaît pas nos
 * routes : il renvoie 404.html, qui réinjecte le chemin demandé dans
 * `?orion_path=`. On restaure ce chemin SANS perdre le préfixe — sinon tous les
 * liens générés pointeraient hors du site.
 */
function setup() {
  const { pathname, search } = window.location;
  const base = assetBase();
  const prefix = base !== '/' ? base.slice(0, -1) : '';

  // Une copie posée sur un disque s'ouvre souvent sur « mon-dossier/index.html » :
  // ce fichier n'est pas une route. On revient sur le dossier, sinon l'app
  // s'affiche vide (bandeau, mais aucune page reconnue).
  if (/\/index\.html?$/i.test(pathname)) {
    window.history.replaceState(null, '', `${prefix}/`);
  }

  const params = new URLSearchParams(search);
  const deep = params.get('orion_path');
  if (deep && deep.startsWith('/')) {
    params.delete('orion_path');
    const rest = params.toString();
    const target = `${prefix}${deep}${rest ? `${deep.includes('?') ? '&' : '?'}${rest}` : ''}`;
    window.history.replaceState(null, '', target);
  }

  return base;
}

const base = setup();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <ProfilesProvider>
        <LibraryProvider>
          <BrowserRouter basename={base}>
            <App />
          </BrowserRouter>
        </LibraryProvider>
      </ProfilesProvider>
    </ErrorBoundary>
  </React.StrictMode>
);

// Télécommandes de TV, box et consoles : les flèches changent de carte.
installerNavigationTv();
