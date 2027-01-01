import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { assetUrl, avatarSrc, isAvatarId, isAvatarValue } from '../lib/site';
import DEFAULT_AVATARS from '../data/default-avatars.json';

/**
 * Profils à la Netflix : une liste de profils (nom + avatar Netflix), un profil
 * actif. Tout est stocké localement (aucun compte, aucun serveur).
 *
 * La table complète des 1190 avatars n'est PAS embarquée dans le bundle (elle
 * pèse 231 Ko) : elle est chargée à la demande par useAvatars(), uniquement
 * quand l'écran de profils s'affiche. Seuls 23 avatars « classiques » restent
 * synchrones, pour attribuer un avatar par défaut à un nouveau profil.
 */
const ProfilesContext = createContext(null);
const KEY = 'orion.profiles.v1';

/** Profil de secours : quand personne n'a encore choisi (ou hors Providers). */
export const GUEST_ID = 'guest';
export const MAX_PROFILES = 8;
export const CLASSIC_AVATARS = DEFAULT_AVATARS.map((a) => a.id);

function uid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Avatar par défaut : un « classique » Netflix, tournant selon la graine. */
export function defaultAvatar(seed = 0) {
  return CLASSIC_AVATARS[Math.abs(Math.trunc(seed)) % CLASSIC_AVATARS.length];
}

/** URL de l'image d'un avatar, avec repli sur un avatar classique si inconnu. */
export function avatarUrl(id) {
  return avatarSrc(id) || avatarSrc(defaultAvatar(String(id || '').length));
}

export { isAvatarId };

function sanitize(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const profiles = Array.isArray(raw.profiles)
    ? raw.profiles
        .filter((p) => p && isAvatarId(p.id) && typeof p.name === 'string' && p.name.trim())
        .slice(0, MAX_PROFILES)
        .map((p) => ({
          id: p.id,
          name: String(p.name).trim().slice(0, 24),
          avatar: isAvatarValue(p.avatar) ? p.avatar : defaultAvatar(p.name.length),
          kid: Boolean(p.kid),
        }))
    : [];
  const current = profiles.some((p) => p.id === raw.current) ? raw.current : null;
  return { profiles, current };
}

function read() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { profiles: [], current: null };
    return sanitize(JSON.parse(raw)) || { profiles: [], current: null };
  } catch {
    return { profiles: [], current: null };
  }
}

export function ProfilesProvider({ children }) {
  const [state, setState] = useState(read);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* stockage indisponible (navigation privée) : on garde l'état en mémoire */
    }
  }, [state]);

  const value = useMemo(() => ({
    profiles: state.profiles,
    current: state.current,
    currentProfile: state.profiles.find((p) => p.id === state.current) || null,
    /** Identifiant de bibliothèque à utiliser (toujours défini). */
    libraryId: state.current || GUEST_ID,
    needsProfile: state.profiles.length === 0 || !state.current,
    hasProfiles: state.profiles.length > 0,

    createProfile: (data) => {
      const name = String(data?.name || '').trim().slice(0, 24);
      if (!name) return null;
      const profile = {
        id: uid(),
        name,
        avatar: isAvatarValue(data?.avatar) ? data.avatar : defaultAvatar(name.length + Date.now()),
        kid: Boolean(data?.kid),
      };
      setState((s) => (s.profiles.length >= MAX_PROFILES ? s : { profiles: [...s.profiles, profile], current: profile.id }));
      return profile;
    },

    updateProfile: (id, patch) =>
      setState((s) => ({
        ...s,
        profiles: s.profiles.map((p) => (p.id === id ? { ...p, ...patch, id: p.id, name: String(patch.name ?? p.name).slice(0, 24) } : p)),
      })),

    removeProfile: (id) =>
      setState((s) => {
        const profiles = s.profiles.filter((p) => p.id !== id);
        return { profiles, current: s.current === id ? null : s.current };
      }),

    switchProfile: (id) => setState((s) => (s.profiles.some((p) => p.id === id) ? { ...s, current: id } : s)),

    /** Retour à l'écran « Qui regarde ? ». */
    signOut: () => setState((s) => ({ ...s, current: null })),
  }), [state]);

  return <ProfilesContext.Provider value={value}>{children}</ProfilesContext.Provider>;
}

/** Utilisable HORS ProfilesProvider (tests, rendu isolé) : retombe sur le invité. */
export function useProfiles() {
  const ctx = useContext(ProfilesContext);
  if (ctx) return ctx;
  return {
    profiles: [],
    current: null,
    currentProfile: null,
    libraryId: GUEST_ID,
    needsProfile: false,
    hasProfiles: false,
    createProfile: () => null,
    updateProfile: () => {},
    removeProfile: () => {},
    switchProfile: () => {},
    signOut: () => {},
  };
}

/* ── Table complète des avatars, chargée à la demande ───────────────────── */

let cache = null;
let pending = null;

export function loadAvatars() {
  if (cache) return Promise.resolve(cache);
  if (!pending) {
    pending = fetch(assetUrl('data/netflix-avatars.json'))
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((list) => {
        cache = Array.isArray(list) ? list.filter((a) => isAvatarId(a.id) && a.file) : [];
        return cache;
      })
      .catch(() => {
        pending = null;
        return [];
      });
  }
  return pending;
}

/** { avatars, loading, error } — vide tant que la table n'est pas arrivée. */
export function useAvatars() {
  const [avatars, setAvatars] = useState(cache || []);
  const [loading, setLoading] = useState(!cache);

  useEffect(() => {
    if (cache) {
      setAvatars(cache);
      setLoading(false);
      return undefined;
    }
    let alive = true;
    loadAvatars().then((list) => {
      if (alive) {
        setAvatars(list);
        setLoading(false);
      }
    });
    return () => { alive = false; };
  }, []);

  return { avatars, loading };
}
