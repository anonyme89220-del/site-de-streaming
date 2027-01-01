import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import ChannelCard from './ChannelCard';

/**
 * Rail de chaînes : mêmes gestes que les rails de films
 * (glisser-déposer, molette → horizontal, flèches, clavier) + masques de bord.
 * Tous les hooks sont appelés AVANT le retour anticipé (voir MediaRow).
 */
export default function ChannelRail({ title, hint, channels = [], withArrows = true, compact = false, actions = null }) {
  const ref = useRef(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  const drag = useRef({ active: false, startX: 0, startScroll: 0, moved: false });

  const measure = () => {
    const el = ref.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setEdges({ start: el.scrollLeft <= 4, end: el.scrollLeft >= max - 4 });
  };

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      const canX = el.scrollWidth - el.clientWidth > 8;
      if (!canX || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      el.scrollLeft += e.deltaY;
      e.preventDefault();
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('resize', measure);
    measure();
    return () => { el.removeEventListener('wheel', onWheel); window.removeEventListener('resize', measure); };
  }, [channels.length]);

  if (!channels.length) return null;

  const scroll = (dir) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * Math.max(el.clientWidth * 0.8, 320), behavior: 'smooth' });
  };

  const onPointerDown = (e) => {
    if (e.pointerType === 'touch') return;
    const el = ref.current;
    if (!el) return;
    drag.current = { active: true, startX: e.clientX, startScroll: el.scrollLeft, moved: false };
    el.classList.add('is-grabbing');
  };
  const onPointerMove = (e) => {
    const el = ref.current;
    if (!drag.current.active || !el) return;
    const dx = e.clientX - drag.current.startX;
    if (Math.abs(dx) > 4) drag.current.moved = true;
    el.scrollLeft = drag.current.startScroll - dx;
  };
  const endDrag = () => {
    drag.current.active = false;
    ref.current?.classList.remove('is-grabbing');
  };
  const onClickCapture = (e) => {
    if (drag.current.moved) { e.preventDefault(); e.stopPropagation(); drag.current.moved = false; }
  };

  const arrows = withArrows && (
    <div className="rail-arrows">
      <button onClick={() => scroll(-1)} disabled={edges.start} aria-label="Chaînes précédentes"><ChevronLeft size={18} /></button>
      <button onClick={() => scroll(1)} disabled={edges.end} aria-label="Chaînes suivantes"><ChevronRight size={18} /></button>
    </div>
  );

  const rail = (
    <div className="rail-wrap">
      <div
        className={`channel-rail ${compact ? 'is-compact' : ''}`}
        ref={ref}
        onScroll={measure}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        onClickCapture={onClickCapture}
        tabIndex={0}
        role="group"
        aria-label={title || 'Chaînes'}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') { e.preventDefault(); scroll(1); }
          if (e.key === 'ArrowLeft') { e.preventDefault(); scroll(-1); }
        }}
      >
        {channels.map((c) => <ChannelCard key={c.slug} channel={c} />)}
      </div>
      <span className={`rail-fade rail-fade--l ${edges.start ? 'is-hidden' : ''}`} aria-hidden="true" />
      <span className={`rail-fade rail-fade--r ${edges.end ? 'is-hidden' : ''}`} aria-hidden="true" />
    </div>
  );

  if (!title) return rail;

  return (
    <section className="row-section">
      <div className="row-head">
        <div>
          {hint && <span className="section-eyebrow">{hint}</span>}
          <h2 className="section-title">{title}</h2>
        </div>
        <div className="row-head-right">
          {actions}
          {arrows}
        </div>
      </div>
      {rail}
    </section>
  );
}
