import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, Plus, Settings2 } from 'lucide-react';
import { useProfiles } from '../context/ProfilesContext';
import AvatarImg from './AvatarImg';

/**
 * Pastille de profil dans l'en-tête : avatar courant + menu de changement
 * de profil (Netflix). Le menu se ferme sur clic extérieur, sur Échap,
 * et dès qu'une route change.
 */
export default function ProfileMenu() {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const navigate = useNavigate();
  const { profiles, currentProfile, switchProfile, signOut } = useProfiles();

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);



  const go = (path) => {
    setOpen(false);
    navigate(path);
  };

  return (
    <div className="pfm" ref={wrapRef}>
      <button
        type="button"
        className={`pfm-btn ${open ? 'is-open' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={currentProfile ? `Profil ${currentProfile.name}` : 'Choisir un profil'}
      >
        {currentProfile ? (
          <AvatarImg className="pfm-avatar" id={currentProfile?.avatar} name={currentProfile?.name} size={30} />
        ) : (
          <span className="pfm-avatar pfm-avatar-empty"><Plus size={16} /></span>
        )}
        <ChevronDown size={14} className="pfm-caret" />
      </button>

      {open && (
        <div className="pfm-menu" role="menu">
          <p className="pfm-caption">Changer de profil</p>
          <ul className="pfm-list">
            {profiles.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    role="menuitem"
                    className={`pfm-item ${p.id === currentProfile?.id ? 'is-current' : ''}`}
                    onClick={() => {
                      switchProfile(p.id);
                      setOpen(false);
                    }}
                  >
                    <AvatarImg id={p.avatar} name={p.name} size={34} />
                    <span>{p.name}</span>
                    {p.kid && <em className="pfm-kid">enfant</em>}
                  </button>
                </li>
            ))}
          </ul>
          <div className="pfm-sep" />
          <button type="button" role="menuitem" className="pfm-item pfm-action" onClick={() => go('/profils')}>
            <Settings2 size={16} /> Gérer les profils
          </button>
          <button
            type="button"
            role="menuitem"
            className="pfm-item pfm-action"
            onClick={() => {
              signOut();
              go('/profils');
            }}
          >
            <LogOut size={16} /> Changer de profil
          </button>
        </div>
      )}
    </div>
  );
}
