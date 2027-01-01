/**
 * Amorce de stockage partagée par les suites de tests.
 *
 * Layout redirige vers /profils tant qu'aucun profil n'est actif (c'est le
 * comportement voulu) : les harnais qui veulent tester les pages de contenu
 * doivent donc simuler un profil choisi, exactement comme main.jsx le trouve
 * en conditions réelles.
 */
export const PROFILES_KEY = 'orion.profiles.v1';

/** Id au format UUID : sanitize() rejette tout le reste (volontaire). */
export const TEST_PROFILE_ID = '00000000-0000-4000-8000-000000000001';
export const TEST_AVATAR_ID = '143660e0-36c7-11e8-b308-0e1f42e0af2a';

export const SEEDED_PROFILES = JSON.stringify({
  profiles: [{ id: TEST_PROFILE_ID, name: 'Test', avatar: TEST_AVATAR_ID, kid: false }],
  current: TEST_PROFILE_ID,
});

export function seedProfiles(store) {
  store.setItem(PROFILES_KEY, SEEDED_PROFILES);
  return store;
}

/** localStorage minimal pour le rendu serveur (node). */
export function memoryStorage(initial = { [PROFILES_KEY]: SEEDED_PROFILES }) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
    _map: map,
  };
}
