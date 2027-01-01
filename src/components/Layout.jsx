import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import Header from './Header';
import Footer from './Footer';
import ErrorBoundary from './ErrorBoundary';
import BottomDock from './BottomDock';
import StringLights from './StringLights';
import Snowfall from './Snowfall';
import { useProfiles } from '../context/ProfilesContext';

export default function Layout() {
  const { pathname } = useLocation();
  const { needsProfile } = useProfiles();
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [pathname]);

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
      <StringLights />
      <Snowfall />
    </div>
  );
}
