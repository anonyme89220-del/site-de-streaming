import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import App from '../src/App';
import { LibraryProvider } from '../src/context/LibraryContext';
import { ProfilesProvider } from '../src/context/ProfilesContext';
import { memoryStorage } from './test-seed.mjs';

const routes = ['/', '/films', '/series', '/tv', '/sagas', '/ma-liste', '/recherche?q=dune', '/title/movie/27205', '/watch/movie/27205', '/tv/watch/france-2-hd-b', '/profils', '/extraits', '/nope'];
// Profil déjà choisi : sinon Layout redirige tout vers /profils et on ne testerait que l'écran d'accueil.
globalThis.localStorage = memoryStorage();

let failures = 0;
for (const route of routes) {
  try {
    const html = renderToString(
      <ProfilesProvider>
        <LibraryProvider>
          <MemoryRouter initialEntries={[route]}>
            <App />
          </MemoryRouter>
        </LibraryProvider>
      </ProfilesProvider>
    );
    const size = html.length;
    if (size < 200) { console.log(`FAIL ${route} → rendu vide (${size} octets)`); failures++; }
    else console.log(`OK   ${route.padEnd(28)} ${size} octets`);
  } catch (e) {
    console.log(`CRASH ${route} → ${e.message}`);
    failures++;
  }
}
console.log(failures ? `\n${failures} échec(s)` : '\nToutes les routes rendues sans erreur');
process.exit(failures ? 1 : 0);
