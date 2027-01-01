import { useEffect, useRef } from 'react';
import { NavLink } from 'react-router-dom';

/**
 * Onglets de navigation en « bulles », comme Netflix : bandeau horizontal
 * défilable au pouce, pastille active sous la ligne, et recentrage automatique
 * de l'onglet courant quand on change de page.
 */
const TABS = [
  { to: '/', label: 'Accueil', end: true },
  { to: '/reprendre', label: 'Reprendre' },
  { to: '/films', label: 'Films' },
  { to: '/series', label: 'Séries' },
  { to: '/tv', label: 'TV en direct', dot: true },
  { to: '/sagas', label: 'Sagas' },
  { to: '/extraits', label: 'Extraits' },
];

export default function NavPills({ className = '' }) {
  const rowRef = useRef(null);

  // Recentre l'onglet actif (utile sur mobile, où la bande déborde).
  useEffect(() => {
    const el = rowRef.current?.querySelector('.pill.is-active');
    if (!el || !rowRef.current) return;
    const row = rowRef.current;
    const target = Math.max(0, el.offsetLeft - row.clientWidth / 2 + el.clientWidth / 2);
    // scrollTo n'est pas garanti (jsdom, vieux WebViews) : repli sur scrollLeft.
    if (typeof row.scrollTo === 'function') row.scrollTo({ left: target, behavior: 'smooth' });
    else row.scrollLeft = target;
  }, []);

  return (
    <nav className={`pill-row ${className}`} ref={rowRef} aria-label="Sections du site">
      {TABS.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={tab.end}
          className={({ isActive }) => `pill ${isActive ? 'is-active' : ''}`}
          aria-label={tab.label}
        >
          {tab.dot && <span className="pill-dot" aria-hidden="true" />}
          {tab.label}
        </NavLink>
      ))}
    </nav>
  );
}
