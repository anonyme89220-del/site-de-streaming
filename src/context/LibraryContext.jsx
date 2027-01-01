import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const LibraryContext = createContext(null);
const KEY = 'orion.library.v1';

const initial = {
  favorites: [],
  progress: [],
  lang: 'vf',
};

function read() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return initial;
    return { ...initial, ...JSON.parse(raw) };
  } catch {
    return initial;
  }
}

export function LibraryProvider({ children }) {
  const [state, setState] = useState(read);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* stockage indisponible */
    }
  }, [state]);

  const value = useMemo(() => ({
    ...state,
    isFavorite: (type, id) => state.favorites.some((f) => f.type === type && f.id === id),
    toggleFavorite: (item, type) =>
      setState((s) => {
        const id = item.id;
        const exists = s.favorites.some((f) => f.type === type && f.id === id);
        return {
          ...s,
          favorites: exists
            ? s.favorites.filter((f) => !(f.type === type && f.id === id))
            : [{ id, type, title: item.title || item.name, poster_path: item.poster_path, vote_average: item.vote_average, release_date: item.release_date || item.first_air_date }, ...s.favorites],
        };
      }),
    setLang: (lang) => setState((s) => ({ ...s, lang })),
    saveProgress: (entry) =>
      setState((s) => {
        const key = (x) => `${x.type}-${x.id}-${x.season || 0}-${x.episode || 0}`;
        const rest = s.progress.filter((p) => key(p) !== key(entry));
        return { ...s, progress: [{ ...entry, updatedAt: Date.now() }, ...rest].slice(0, 24) };
      }),
    removeProgress: (type, id) =>
      setState((s) => ({ ...s, progress: s.progress.filter((p) => !(p.type === type && p.id === id)) })),
    clearLibrary: () => setState(initial),
  }), [state]);

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary() {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error('useLibrary doit être utilisé dans LibraryProvider');
  return ctx;
}
