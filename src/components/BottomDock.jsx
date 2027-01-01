import { NavLink, useLocation } from 'react-router-dom';
import { Search, Clapperboard, Bookmark, History } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';

/**
 * Barre du bas, comme l'application Netflix : Recherche, Extraits, Ma liste.
 * Elle flotte sur grand écran (pilule en verre) et se colle au bord en bas de
 * page sur mobile, en réservant la zone de geste (safe-area).
 */
const ITEMS = [
  { to: '/reprendre', label: 'Reprendre', icon: History, count: true },
  { to: '/recherche', label: 'Recherche', icon: Search },
  { to: '/extraits', label: 'Extraits', icon: Clapperboard },
  { to: '/ma-liste', label: 'Ma liste', icon: Bookmark, badge: true },
];

export default function BottomDock() {
  const { favorites, favChannels, progress } = useLibrary();
  const location = useLocation();
  const count = favorites.length + favChannels.length;

  // Sur la page de lecture, la barre disparaît : elle volerait la place de l'iframe.
  const hidden = /^\/(watch|tv\/watch)\//.test(location.pathname);

  return (
    <nav className={`dock ${hidden ? 'is-hidden' : ''}`} aria-label="Raccourcis" aria-hidden={hidden}>
      {ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => `dock-item ${isActive ? 'is-active' : ''}`}
          >
            <span className="dock-ico">
              <Icon size={21} strokeWidth={1.9} />
              {item.badge && count > 0 && <span className="dock-badge">{count > 99 ? '99+' : count}</span>}
              {item.count && progress.length > 0 && <span className="dock-badge is-gold">{progress.length > 99 ? '99+' : progress.length}</span>}
            </span>
            <span className="dock-label">{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}
