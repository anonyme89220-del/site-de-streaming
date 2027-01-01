import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { GUEST_ID, useProfiles } from './ProfilesContext';

/**
 * Bibliothèque (favoris, chaînes suivies, reprise de lecture, langue).
 *
 * v2 : les données sont rangées PAR PROFIL (`byProfile`), ce qui permet à chaque
 * profil d'avoir sa propre liste. Le stockage v1 (données au niveau racine) est
 * migré vers le profil invité à la première lecture.
 */
const LibraryContext = createContext(null);
const KEY = 'orion.library.v1';

const initial = {
  favorites: [],
  favChannels: [],
  progress: [],
  lang: 'vf',
};

function normalizeSlice(raw) {
  if (!raw || typeof raw !== 'object') return initial;
  return {
    favorites: Array.isArray(raw.favorites) ? raw.favorites : [],
    favChannels: Array.isArray(raw.favChannels) ? raw.favChannels : [],
    progress: Array.isArray(raw.progress) ? raw.progress : [],
    lang: raw.lang === 'vo' ? 'vo' : 'vf',
  };
}

function read() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { v: 2, byProfile: {} };
    const parsed = JSON.parse(raw);
    // Format v2 déjà en place
    if (parsed && parsed.v === 2 && parsed.byProfile) {
      const byProfile = {};
      for (const [id, slice] of Object.entries(parsed.byProfile)) byProfile[id] = normalizeSlice(slice);
      return { v: 2, byProfile };
    }
    // Format v1 : données au racine → on les bascule sur le profil invité
    const legacy = normalizeSlice(parsed);
    const hasData = legacy.favorites.length || legacy.favChannels.length || legacy.progress.length;
    return { v: 2, byProfile: hasData ? { [GUEST_ID]: legacy } : {} };
  } catch {
    return { v: 2, byProfile: {} };
  }
}

export function LibraryProvider({ children }) {
  const { libraryId } = useProfiles();
  const [store, setStore] = useState(read);

  // Écrire dans le storage : effet séparé pour ne pas bloquer les rendus.
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(store));
    } catch {
      /* stockage indisponible */
    }
  }, [store]);

  const slice = store.byProfile[libraryId] || initial;

  // Mutation d'une tranche de profil. Tous les hooks sont appelés avant tout
  // retour conditionnel (règle des Hooks) — sinon l'arbre React est démonté.
  const patch = useCallback(
    (fn) =>
      setStore((s) => ({
      v: 2,
        byProfile: { ...s.byProfile, [libraryId]: fn(normalizeSlice(s.byProfile[libraryId])) },
      })),
    [libraryId]
  );

  const value = useMemo(() => ({
    ...slice,
    profileId: libraryId,
    isFavorite: (type, id) => slice.favorites.some((f) => f.type === type && f.id === id),
    toggleFavorite: (item, type) =>
      patch((s) => {
        const exists = s.favorites.some((f) => f.type === type && f.id === item.id);
        return {
          ...s,
          favorites: exists
            ? s.favorites.filter((f) => !(f.type === type && f.id === item.id))
            : [{ id: item.id, type, title: item.title || item.name, poster_path: item.poster_path, vote_average: item.vote_average, release_date: item.release_date || item.first_air_date }, ...s.favorites],
        };
      }),
    isChannelFav: (slug) => slice.favChannels.some((c) => c.slug === slug),
    toggleChannel: (channel) =>
      patch((s) => {
        const exists = s.favChannels.some((c) => c.slug === channel.slug);
        return {
          ...s,
          favChannels: exists
            ? s.favChannels.filter((c) => c.slug !== channel.slug)
            : [{ slug: channel.slug, name: channel.name, category: channel.category, country: channel.country }, ...s.favChannels],
        };
      }),
    setLang: (lang) => patch((s) => ({ ...s, lang: lang === 'vo' ? 'vo' : 'vf' })),
    saveProgress: (entry) =>
      patch((s) => {
        const key = (x) => `${x.type}-${x.id}-${x.season || 0}-${x.episode || 0}`;
        const rest = s.progress.filter((p) => key(p) !== key(entry));
        return { ...s, progress: [{ ...entry, updatedAt: Date.now() }, ...rest].slice(0, 24) };
      }),
    /**
     * Pointe la lecture en cours : ajoute `delta` secondes au temps déjà mémorisé
     * pour CET épisode et remonte l'entrée en tête. C'est ce qui rend « Reprendre »
     * honnête : la carte sait où tu t'es arrêté, pas seulement ce que tu as ouvert.
     */
    noteProgress: (entry, delta = 0) =>
      patch((s) => {
        const key = (x) => `${x.type}-${x.id}-${x.season || 0}-${x.episode || 0}`;
        const avant = s.progress.find((x) => key(x) === key(entry));
        const minutes = entry.duration ? Math.round(((avant?.seconds || 0) + delta) / 60 * 10) / 10 : null;
        const fusion = {
          ...(avant || {}),
          ...entry,
          seconds: Math.max(0, Math.round((avant?.seconds || 0) + delta)),
          minutesVue: minutes === null ? (avant?.minutesVue ?? null) : minutes,
          updatedAt: Date.now(),
        };
        const reste = s.progress.filter((x) => key(x) !== key(entry));
        return { ...s, progress: [fusion, ...reste].slice(0, 24) };
      }),
    removeProgress: (type, id) =>
      patch((s) => ({ ...s, progress: s.progress.filter((p) => !(p.type === type && p.id === id)) })),
    clearProgress: () => patch((s) => ({ ...s, progress: [] })),
    clearLibrary: () => patch(() => initial),
  }), [slice, libraryId, patch]);

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary() {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error('useLibrary doit être utilisé dans LibraryProvider');
  return ctx;
}
