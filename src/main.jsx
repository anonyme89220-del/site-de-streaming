import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import { LibraryProvider } from './context/LibraryContext';
import { ProfilesProvider } from './context/ProfilesContext';
import { KNOWN_ROUTES } from './lib/site';
import './styles.css';
import './theme-v2.css';
import './theme-v3.css';
import './theme-fetes.css';
import { installerNavigationTv } from './lib/spatialNav';

/**
 * Sur GitHub Pages en site de projet, l'app vit sous /<repo>/.
 *
 * GitHub Pages ne connaît pas les routes SPA : il renvoie 404.html, qui réinjecte
 * le chemin demandé dans `?orion_path=`. On restaure ce chemin SANS perdre le
 * préfixe /<repo>/ — sinon tous les liens générés pointeraient hors du site.
 */
function setup() {
  const { hostname, pathname, search } = window.location;
  const seg = pathname.split('/').filter(Boolean);
  const isProjectPage = hostname.endsWith('github.io') && seg.length > 0 && !KNOWN_ROUTES.includes(seg[0]);
  const repoBase = isProjectPage ? `/${seg[0]}` : '';

  const params = new URLSearchParams(search);
  const deep = params.get('orion_path');
  if (deep && deep.startsWith('/')) {
    params.delete('orion_path');
    const rest = params.toString();
    const target = `${repoBase}${deep}${rest ? `${deep.includes('?') ? '&' : '?'}${rest}` : ''}`;
    window.history.replaceState(null, '', target);
  }

  return repoBase ? `${repoBase}/` : '/';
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
