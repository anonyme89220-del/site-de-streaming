import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { PLATFORMS } from '../config';
import { assetUrl } from '../lib/site';

/**
 * Rail « Plateformes » : une tuile par service, logo officiel peint en couleur de marque.
 *
 * Le logo est rendu par `mask-image` (la forme du PNG) teintée avec `--mark`, et non en
 * `<img>` brut : les logos TMDB arrivent tantôt sur fond noir, tantôt sur fond blanc,
 * tantôt multicolores. Peindre la silhouette donne 13 tuiles cohérentes sur fond sombre.
 * Repli : sans `mask-image`, on retombe sur l'<img> (visible, juste moins unifié) —
 * et le nom de la plateforme est toujours écrit, donc la tuile reste lisible.
 */
export default function PlatformRail() {
  const railRef = useRef(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const measure = useCallback(() => {
    const el = railRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setEdges({ start: el.scrollLeft <= 4, end: el.scrollLeft >= max - 4 });
  }, []);

  useEffect(() => {
    const el = railRef.current;
    if (!el) return undefined;
    measure();
    el.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      el.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, [measure]);

  const scroll = (dir) => {
    const el = railRef.current;
    if (!el) return;
    if (typeof el.scrollBy === 'function') el.scrollBy({ left: dir * Math.max(el.clientWidth * 0.72, 240), behavior: 'smooth' });
    else el.scrollLeft += dir * Math.max(el.clientWidth * 0.72, 240);
  };

  return (
    <section className="plat-rail" aria-label="Plateformes de streaming">
      <header className="plat-head">
        <h2 className="section-title">Plateformes</h2>
        <div className="row-nav">
          <button className="row-btn" onClick={() => scroll(-1)} disabled={edges.start} aria-label="Plateformes précédentes">
            <ChevronLeft size={18} />
          </button>
          <button className="row-btn" onClick={() => scroll(1)} disabled={edges.end} aria-label="Plateformes suivantes">
            <ChevronRight size={18} />
          </button>
        </div>
      </header>

      <div className="plat-row" ref={railRef}>
        {PLATFORMS.map((p) => (
          <Link
            key={p.slug}
            to={`/plateforme/${p.slug}`}
            className={`plat-card ${p.mode === 'image' ? 'is-image' : ''}`}
            style={{ '--tint': p.tint, '--bg': p.bg, '--mark': p.mark, '--logo': `url(${assetUrl(p.logo)})` }}
          >
            <span className="plat-glow" aria-hidden="true" />
            {/* silhouette peinte via mask-image (voir theme-v3.css) */}
            <span className="plat-mark" aria-hidden="true" />
            {/* repli : navigateurs sans mask-image → le PNG tel quel */}
            <img className="plat-img" src={assetUrl(p.mode === 'image' && p.raw ? p.raw : p.logo)} alt="" aria-hidden="true" />
            <span className="plat-name">{p.name}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
