import { useCallback } from 'react';
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { SHOW_GATE_ON_START } from './config';
import Layout from './components/Layout';
import Home from './pages/Home';
import Catalog from './pages/Catalog';
import Detail from './pages/Detail';
import Watch from './pages/Watch';
import TV from './pages/TV';
import TVWatch from './pages/TVWatch';
import Sagas from './pages/Sagas';
import Search from './pages/Search';
import MyList from './pages/MyList';
import NotFound from './pages/NotFound';
import Profiles from './pages/Profiles';
import Clips from './pages/Clips';
import Platform from './pages/Platform';
import Gallery from './pages/Gallery';
import GalleryAdmin from './pages/GalleryAdmin';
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
    </>
  );
}
