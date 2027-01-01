import { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Pencil, Plus, Trash2, Check, X } from 'lucide-react';
import AvatarPicker from '../components/AvatarPicker';
import { avatarUrl, defaultAvatar, useAvatars, useProfiles } from '../context/ProfilesContext';
import { avatarSrc } from '../lib/site';

const MAX_PROFILES = 8;
const blankDraft = () => ({ id: null, name: '', avatar: defaultAvatar(Date.now()), kid: false });

/**
 * Écran « Qui regarde ? » + gestion des profils (création, renommage, avatar,
 * profil enfant, suppression). Un seul écran, deux modes, comme Netflix.
 */
export default function Profiles() {
  const navigate = useNavigate();
  const { profiles, current, createProfile, updateProfile, removeProfile, switchProfile } = useProfiles();
  const { avatars } = useAvatars();

  const [managing, setManaging] = useState(false);
  const [draft, setDraft] = useState(null);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState('');

  const first = profiles.length === 0;
  const title = useMemo(() => (draft ? (draft.id ? 'Modifier le profil' : 'Nouveau profil') : 'Qui regarde ?'), [draft]);

  const openCreate = useCallback(() => {
    setError('');
    setDraft(blankDraft());
  }, []);

  const openEdit = useCallback((p) => {
    setError('');
    setDraft({ ...p });
  }, []);

  const closeDraft = useCallback(() => {
    setDraft(null);
    setPicking(false);
    setError('');
  }, []);

  const save = useCallback(() => {
    const name = draft.name.trim();
    if (!name) return setError('Donne un nom à ce profil.');
    if (name.length > 24) return setError('24 caractères maximum.');
    if (draft.id) updateProfile(draft.id, { name, avatar: draft.avatar, kid: draft.kid });
    else if (profiles.length >= MAX_PROFILES) return setError(`Maximum ${MAX_PROFILES} profils.`);
    else createProfile({ name, avatar: draft.avatar, kid: draft.kid });
    closeDraft();
  }, [draft, profiles.length, createProfile, updateProfile, closeDraft]);

  const choose = useCallback((id) => {
    switchProfile(id);
    navigate('/');
  }, [switchProfile, navigate]);


  // — Formulaire de création / modification —
  if (draft) {
    return (
      <section className="pf-page pf-page-edit">
        <button type="button" className="pf-back" onClick={closeDraft}>
          <ArrowLeft size={17} /> Retour
        </button>
        <h1 className="pf-title">{title}</h1>

        <div className="pf-edit-grid">
          <div className="pf-edit-avatar">
            <button type="button" className="pf-avatar-btn" onClick={() => setPicking(true)} aria-label="Choisir un avatar">
              <img src={avatarUrl(draft.avatar)} alt="" width={160} height={160} onError={(e) => { e.currentTarget.style.opacity = '0.25'; }} />
              <span className="pf-avatar-cta">Changer l'avatar</span>
            </button>
            <p className="pf-hint">Parmi {avatars.length || 1190} avatars Netflix — Stranger Things, Wednesday, Arcane, She-Ra, Cobra Kai…</p>
          </div>

          <form
            className="pf-form"
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            <label className="pf-label" htmlFor="pf-name">Nom du profil</label>
            <input
              id="pf-name"
              className="pf-input"
              value={draft.name}
              onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
              placeholder="Pseudonyme"
              maxLength={24}
              autoFocus
            />
            <label className="pf-kid">
              <input
                type="checkbox"
                checked={draft.kid}
                onChange={(e) => setDraft((d) => ({ ...d, kid: e.target.checked }))}
              />
              Profil enfant
            </label>
            {error && <p className="pf-error" role="alert">{error}</p>}
            <div className="pf-form-actions">
              <button type="submit" className="btn btn-primary"><Check size={16} /> Terminé</button>
              <button type="button" className="btn btn-ghost" onClick={closeDraft}><X size={16} /> Annuler</button>
              {draft.id && (
                <button
                  type="button"
                  className="btn btn-ghost pf-delete"
                  onClick={() => {
                    removeProfile(draft.id);
                    closeDraft();
                  }}
                >
                  <Trash2 size={16} /> Supprimer
                </button>
              )}
            </div>
          </form>
        </div>

        {picking && (
          <AvatarPicker
            value={draft.avatar}
            onChange={(id) => setDraft((d) => ({ ...d, avatar: id }))}
            onClose={() => setPicking(false)}
          />
        )}
      </section>
    );
  }

  // — Écran de sélection —
  return (
    <section className="pf-page">
      <h1 className="pf-title">{first ? 'Crée ton premier profil' : 'Qui regarde ?'}</h1>
      {first && <p className="pf-lead">Chaque profil a ses propres favoris, sa liste de chaînes suivies et sa langue.</p>}

      <ul className="pf-grid">
        {profiles.map((p) => (
          <li key={p.id} className={`pf-item ${p.id === current ? 'is-current' : ''}`}>
            <button type="button" className="pf-card" onClick={() => (managing ? openEdit(p) : choose(p.id))}>
              <span className="pf-avatar">
                <img src={avatarSrc(p.avatar) || avatarUrl(p.avatar)} alt="" width={144} height={144} loading="lazy" />
              </span>
              <span className="pf-name">{p.name}</span>
              {p.kid && <span className="pf-kid-tag">Enfant</span>}
              {managing && (
                <span className="pf-edit-tag"><Pencil size={14} /> Modifier</span>
              )}
            </button>
          </li>
        ))}
        {profiles.length < MAX_PROFILES && (
          <li className="pf-item pf-item-add">
            <button type="button" className="pf-card pf-card-add" onClick={openCreate}>
              <span className="pf-avatar pf-avatar-plus"><Plus size={30} /></span>
              <span className="pf-name">Ajouter un profil</span>
            </button>
          </li>
        )}
      </ul>

      {!first && (
        <div className="pf-foot">
          <button type="button" className="btn btn-ghost" onClick={() => setManaging((v) => !v)}>
            {managing ? <Check size={16} /> : <Pencil size={16} />} {managing ? 'Terminé' : 'Gérer les profils'}
          </button>
          {current && (
            <button type="button" className="btn btn-ghost" onClick={() => navigate('/')}>Continuer sans changer</button>
          )}
        </div>
      )}
    </section>
  );
}
