import { Routes, Route } from 'react-router-dom';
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

export default function App() {
  return (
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
        <Route path="/title/:type/:id" element={<Detail />} />
        <Route path="/watch/:type/:id" element={<Watch />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
