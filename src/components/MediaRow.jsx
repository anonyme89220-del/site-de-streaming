import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react';
import MediaCard from './MediaCard';

/**
 * Rail horizontal : molette convertie, glisser-déposer souris, flèches clavier,
 * boutons toujours actifs avec état fin de course, masques de bord pour suggérer le défilement.
 */
export default function MediaRow({ title, subtitle, items = [], type, viewAll, wide = false, ranked = false, actions = null }) {
  const railRef = useRef(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  const drag = useRef({ active: false, startX: 0, startScroll: 0, moved: false });
  const count = items?.length || 0;

  // ⚠ TOUS les hooks avant tout retour anticipé. Ce composant est rendu avec
  // items=[] (pendant le chargement) puis avec les items : un `return` placé plus
  // haut fait varier le nombre de hooks entre deux rendus
  // (« Rendered more hooks than during the previous render ») → arbre démonté → écran noir.
  const measure = useCallback(() => {
    const el = railRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setEdges({ start: el.scrollLeft <= 4, end: el.scrollLeft >= max - 4 });
  }, []);

  const scroll = (dir) => {
    const el = railRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(el.clientWidth * 0.8, 260), behavior: 'smooth' });
  };

  // — glisser-déposer (souris / stylet) —
  const onPointerDown = (e) => {
    if (e.pointerType === 'touch') return; // le geste natif suffit sur mobile
    const el = railRef.current;
    if (!el) return;
    drag.current = { active: true, startX: e.clientX, startScroll: el.scrollLeft, moved: false };
    el.classList.add('is-grabbing');
  };
  const onPointerMove = (e) => {
    const el = railRef.current;
    if (!drag.current.active || !el) return;
    const dx = e.clientX - drag.current.startX;
    if (Math.abs(dx) > 4) drag.current.moved = true;
    el.scrollLeft = drag.current.startScroll - dx;
  };
  const endDrag = () => {
    const el = railRef.current;
    drag.current.active = false;
    el?.classList.remove('is-grabbing');
  };
  // empêche le clic fantôme après un glissement
  const onClickCapture = (e) => {
    if (drag.current.moved) { e.preventDefault(); e.stopPropagation(); drag.current.moved = false; }
  };

  // — molette : verticale → horizontale, en écouteur natif NON passif.
  // React attache « wheel » en passif sur le root : preventDefault() y serait ignoré.
  useEffect(() => {
    const el = railRef.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      const canX = el.scrollWidth - el.clientWidth > 8;
      if (!canX || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      el.scrollLeft += e.deltaY;
      e.preventDefault();
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    const onResize = () => measure();
    window.addEventListener('resize', onResize);
    measure();
    return () => { el.removeEventListener('wheel', onWheel); window.removeEventListener('resize', onResize); };
  }, [measure, count]);

  if (!count) return null;

  // maintenant seulement, on peut sortir sans rien rendre
  if (!items.length) return null;

  return (
    <section className="row-section">
      <div className="row-head">
        <div>
          {subtitle && <span className="section-eyebrow">{subtitle}</span>}
          <h2 className="section-title">{title}</h2>
        </div>
        <div className="row-head-right">
          {actions}
          {viewAll && <Link to={viewAll} className="text-link">Tout voir <ArrowRight size={15} /></Link>}
          <div className="rail-arrows">
            <button onClick={() => scroll(-1)} disabled={edges.start} aria-label="Défiler à gauche"><ChevronLeft size={18} /></button>
            <button onClick={() => scroll(1)} disabled={edges.end} aria-label="Défiler à droite"><ChevronRight size={18} /></button>
          </div>
        </div>
      </div>

      <div className="rail-wrap">
        <div
          className={`media-rail ${ranked ? 'is-ranked' : ''}`}
          ref={railRef}
          onScroll={measure}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerLeave={endDrag}
          onClickCapture={onClickCapture}
          tabIndex={0}
          role="group"
          aria-label={title}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') { e.preventDefault(); scroll(1); }
            if (e.key === 'ArrowLeft') { e.preventDefault(); scroll(-1); }
          }}
        >
          {items.map((item, i) => (
            <MediaCard key={`${item.id}-${i}`} item={item} type={type} wide={wide} rank={ranked ? i + 1 : null} />
          ))}
        </div>
        <span className={`rail-fade rail-fade--l ${edges.start ? 'is-hidden' : ''}`} aria-hidden="true" />
        <span className={`rail-fade rail-fade--r ${edges.end ? 'is-hidden' : ''}`} aria-hidden="true" />
      </div>
    </section>
  );
}
