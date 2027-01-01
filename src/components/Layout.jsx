import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import Header from './Header';
import Footer from './Footer';
import ErrorBoundary from './ErrorBoundary';
import BottomDock from './BottomDock';
import StringLights from './StringLights';
import Snowfall from './Snowfall';
import { useProfiles } from '../context/ProfilesContext';
import { niveauDecor } from '../lib/decor';

/* Le décor (guirlande, neige) monte APRÈS le premier tracé — le catalogue passe
   avant — et son intensité suit la machine : voir src/lib/decor.js. */
export default function Layout() {
  const { pathname } = useLocation();
  const { needsProfile } = useProfiles();
  const [decor, setDecor] = useState(0);
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [pathname]);

  useEffect(() => {
    const niveau = niveauDecor();
    if (!niveau) return undefined;
    const demander = window.requestIdleCallback || ((fn) => setTimeout(fn, 0));
    const id = demander(() => setDecor(niveau), { timeout: 1500 });
    const annuler = window.cancelIdleCallback || clearTimeout;
    return () => annuler(id);
  }, []);

  // Aucun profil actif → on affiche l'écran de sélection, jamais une page vide.
  if (needsProfile && pathname !== '/profils') return <Navigate to="/profils" replace />;

  return (
    <div className="app-shell">
      <Header />
      <main className="app-main" id="main">
        <ErrorBoundary key={pathname}>
          <Outlet />
        </ErrorBoundary>
      </main>
      <Footer />
      <BottomDock />
      {decor > 0 && <StringLights niveau={decor} />}
      {decor > 0 && <Snowfall niveau={decor} />}
    </div>
  );
}
