import { useMemo, useState } from 'react';
import { RefreshCw, ExternalLink, ShieldCheck } from 'lucide-react';
import { zenixUrl, tvChannelUrl } from '../lib/fluxora';

/**
 * Lecteur Fluxora.
 * mode 'vod' : /embed/zenix?tmdb=…&type=…&lang=…&pk=…
 * mode 'tv'  : /embed/tv/{slug}
 * Les paramètres docs Fluxora : pas de sandbox, allow complet, 16/9.
 */
export default function Player({ mode = 'vod', tmdb, type = 'movie', season = 1, episode = 1, lang = 'vf', slug, title = 'Lecteur vidéo' }) {
  const [nonce, setNonce] = useState(0);
  const src = useMemo(() => {
    if (mode === 'tv') return tvChannelUrl(slug);
    return zenixUrl({ tmdb, type, season, episode, lang });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, tmdb, type, season, episode, lang, slug, nonce]);

  return (
    <div className="player-shell">
      <div className="player-frame">
        <iframe
          key={src}
          src={src}
          title={title}
          allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
      <div className="player-toolbar">
        <span className="player-note"><ShieldCheck size={13} /> Lecture sécurisée via Fluxora · sources S1 → S3 basculées automatiquement</span>
        <div className="player-actions">
          <button className="btn btn-mini" onClick={() => setNonce((n) => n + 1)}>
            <RefreshCw size={14} /> Recharger le lecteur
          </button>
          <a className="btn btn-mini" href={src} target="_blank" rel="noreferrer">
            <ExternalLink size={14} /> Ouvrir en plein écran
          </a>
        </div>
      </div>
    </div>
  );
}
