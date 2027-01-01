import { useCallback } from 'react';
import { lazy, Suspense } from 'react';
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { SHOW_GATE_ON_START } from './config';
import Layout from './components/Layout';
import Home from './pages/Home';
import Catalog from './pages/Catalog';
import MyList from './pages/MyList';
import Resume from './pages/Resume';
import NotFound from './pages/NotFound';
import Profiles from './pages/Profiles';

/* Les pages qu'on n'atteint qu'après un clic sont chargées à la demande : sur une
   box TV ou un téléphone, la première page ne paie plus le code du lecteur, de la
   TV en direct ou de l'administration de galerie. Vite les regroupent en fichiers
   séparés, téléchargés en parallèle de l'affichage. */
const Detail = lazy(() => import('./pages/Detail'));
const Watch = lazy(() => import('./pages/Watch'));
const TV = lazy(() => import('./pages/TV'));
const TVWatch = lazy(() => import('./pages/TVWatch'));
const Sagas = lazy(() => import('./pages/Sagas'));
const Search = lazy(() => import('./pages/Search'));
const Clips = lazy(() => import('./pages/Clips'));
const Platform = lazy(() => import('./pages/Platform'));
const Gallery = lazy(() => import('./pages/Gallery'));
const GalleryAdmin = lazy(() => import('./pages/GalleryAdmin'));

// Filet de premier tracé : un anneau discret, pas un écran blanc.
const routeEnCours = (
  <div className="route-loading"><span className="spinner" /></div>
);

import Splash from './components/Splash';

const GATE_KEY = 'orion.gate.seen';

/**
 * Parcours d'ouverture demandé :
 *   intro (logo + nom) → « Qui regarde ? » → accueil.
 *
 * L'intro ne joue qu'une fois par onglet (voir Splash). Ensuite, on n'interrompt
 * JAMAIS un lien profond : on ne renvoie vers le choix du profil que si l'on est
 * bien arrivé sur l'accueil, et seulement au premier chargement de la session.
 */
export default function App() {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const introDone = useCallback(() => {
    if (!SHOW_GATE_ON_START || pathname !== '/') return;
    let fresh;
    try {
      fresh = window.sessionStorage.getItem(GATE_KEY) !== '1';
      if (fresh) window.sessionStorage.setItem(GATE_KEY, '1');
    } catch { fresh = false; /* stockage coupé : on ne force pas la porte */ }
    if (fresh) navigate('/profils', { replace: true });
  }, [navigate, pathname]);

  return (
    <>
      <Splash onDone={introDone} />
      <Suspense fallback={routeEnCours}>
        <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="/films" element={<Catalog type="movie" title="Films" tagline="Catalogue · 8 000+ titres" />} />
          <Route path="/series" element={<Catalog type="tv" title="Séries" tagline="Saisons & épisodes" />} />
          <Route path="/tv" element={<TV />} />
          <Route path="/tv/watch/:slug" element={<TVWatch />} />
          <Route path="/sagas" element={<Sagas />} />
          <Route path="/recherche" element={<Search />} />
          <Route path="/ma-liste" element={<MyList />} />
          <Route path="/reprendre" element={<Resume />} />
          <Route path="/profils" element={<Profiles />} />
          <Route path="/extraits" element={<Clips />} />
          <Route path="/plateforme/:slug" element={<Platform />} />
          <Route path="/galerie" element={<Gallery />} />
          <Route path="/maj-galerie" element={<GalleryAdmin />} />
          <Route path="/title/:type/:id" element={<Detail />} />
          <Route path="/watch/:type/:id" element={<Watch />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
      </Suspense>
    </>
  );
}
