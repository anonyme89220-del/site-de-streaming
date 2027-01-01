import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, Plus, Settings2 } from 'lucide-react';
import { avatarUrl, useProfiles } from '../context/ProfilesContext';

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

  const file = currentProfile ? avatarUrl(currentProfile.avatar) : null;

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
        {file ? (
          <img className="pfm-avatar" src={file} alt="" width={30} height={30} />
        ) : (
          <span className="pfm-avatar pfm-avatar-empty"><Plus size={16} /></span>
        )}
        <ChevronDown size={14} className="pfm-caret" />
      </button>

      {open && (
        <div className="pfm-menu" role="menu">
          <p className="pfm-caption">Changer de profil</p>
          <ul className="pfm-list">
            {profiles.map((p) => {
              const f = avatarUrl(p.avatar);
              return (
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
                    {f && <img src={f} alt="" width={34} height={34} loading="lazy" />}
                    <span>{p.name}</span>
                    {p.kid && <em className="pfm-kid">enfant</em>}
                  </button>
                </li>
              );
            })}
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
