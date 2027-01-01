import { useEffect, useRef, useState } from 'react';
import { SITE_NAME } from '../config';

/**
 * Écran d'ouverture : le sigle ORION se trace, le nom monte lettre par lettre,
 * une lumière balaie le tout, puis l'écran s'efface sur le choix de profil.
 *
 * Trois garde-fous, parce qu'un splash mal pensé agace plus qu'il ne séduit :
 *   · il ne joue qu'une fois par session de onglet (sessionStorage) — pas à
 *     chaque navigation interne ; `?splash=1` le rejoue pour la démo ;
 *   · click, touche ou Échap le coupe immédiatement ;
 *   · prefers-reduced-motion : aucun tracé, juste un fondu court.
 */
const KEY = 'orion.splash.seen';
const FULL_MS = 2100;
const CALM_MS = 700;

function markSeen() {
  try { window.sessionStorage.setItem(KEY, '1'); } catch { /* navigation privée */ }
}

function shouldPlay() {
  if (typeof window === 'undefined') return false;
  try {
    if (new URLSearchParams(window.location.search).get('splash') === '1') return true;
    return window.sessionStorage.getItem(KEY) !== '1';
  } catch {
    return true; // stockage inaccessible : on joue l'intro, elle se coupera seule
  }
}

export default function Splash({ onDone }) {
  const [playing, setPlaying] = useState(shouldPlay);
  const [leaving, setLeaving] = useState(false);
  const timer = useRef(0);

  useEffect(() => {
    if (!playing) return undefined;
    const reduced = typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const total = reduced ? CALM_MS : FULL_MS;

    timer.current = window.setTimeout(() => finish(), total);
    const onKey = (e) => { if (e.key !== 'Tab') finish(); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', finish);
    return () => {
      window.clearTimeout(timer.current);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', finish);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

  function finish() {
    window.clearTimeout(timer.current);
    setLeaving(true);
    markSeen();
    // on laisse le fondu se terminer avant de démonter (sinon il saute)
    window.setTimeout(() => {
      setPlaying(false);
      onDone?.();
    }, 460);
  }

  if (!playing) return null;

  return (
    <div className={`splash ${leaving ? 'is-leaving' : ''}`} role="presentation">
      <div className="splash-stage">
        <svg className="splash-mark" viewBox="0 0 120 120" aria-hidden="true">
          <defs>
            <linearGradient id="orionGold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f6dcae" />
              <stop offset="55%" stopColor="#e8c184" />
              <stop offset="100%" stopColor="#c99a52" />
            </linearGradient>
            <filter id="orionGlow" x="-60%" y="-60%" width="220%" height="220%">
              <feGaussianBlur stdDeviation="3.4" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <g filter="url(#orionGlow)">
            <circle className="s-ring" cx="60" cy="60" r="34" fill="none"
              stroke="url(#orionGold)" strokeWidth="2.6" strokeLinecap="round" />
            <ellipse className="s-orbit" cx="60" cy="60" rx="47" ry="16.5" fill="none"
              stroke="url(#orionGold)" strokeWidth="1.7" opacity=".72"
              transform="rotate(-27 60 60)" strokeLinecap="round" />
            <circle className="s-core" cx="60" cy="60" r="8" fill="url(#orionGold)" />
            <circle className="s-spark" cx="60" cy="60" r="16.5" fill="none"
              stroke="#f6dcae" strokeWidth=".9" opacity=".5" />
            <circle className="s-sat" cx="107" cy="60" r="2.6" fill="#f6dcae" />
          </g>
        </svg>

        <h1 className="splash-name" aria-label={SITE_NAME}>
          {[...SITE_NAME].map((letter, i) => (
            <span key={`${letter}-${i}`} className="splash-letter" style={{ '--i': i }}>{letter}</span>
          ))}
        </h1>
        <p className="splash-tag">Films · Séries · TV en direct</p>
        <span className="splash-skip">Appuyez pour passer</span>
      </div>
    </div>
  );
}
