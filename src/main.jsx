import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import { LibraryProvider } from './context/LibraryContext';
import './styles.css';

const KNOWN_ROUTES = ['films', 'series', 'tv', 'sagas', 'recherche', 'ma-liste', 'title', 'watch'];

/**
 * Sur GitHub Pages en site de projet, l'app vit sous /<repo>/ : on déduit le
 * basename du routeur. Un deep-link renvoyé par 404.html est restauré d'abord.
 */
function basename() {
  const params = new URLSearchParams(window.location.search);
  const deep = params.get('orion_path');
  if (deep && deep.startsWith('/')) {
    params.delete('orion_path');
    const rest = params.toString();
    window.history.replaceState(null, '', deep + (rest ? (deep.includes('?') ? '&' : '?') + rest : ''));
  }
  if (!window.location.hostname.endsWith('github.io')) return '/';
  const first = window.location.pathname.split('/').filter(Boolean)[0] || '';
  return first && !KNOWN_ROUTES.includes(first) ? `/${first}/` : '/';
}

const base = basename();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <LibraryProvider>
        <BrowserRouter basename={base}>
          <App />
        </BrowserRouter>
      </LibraryProvider>
    </ErrorBoundary>
  </React.StrictMode>
);
