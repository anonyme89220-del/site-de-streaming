import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react';
import MediaCard from './MediaCard';

export default function MediaRow({ title, subtitle, items = [], type, viewAll, wide = false, ranked = false }) {
  const railRef = useRef(null);

  if (!items.length) return null;

  const scroll = (dir) => {
    const el = railRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * (el.clientWidth * 0.78), behavior: 'smooth' });
  };

  return (
    <section className="row-section">
      <div className="row-head">
        <div>
          {subtitle && <span className="section-eyebrow">{subtitle}</span>}
          <h2 className="section-title">{title}</h2>
        </div>
        <div className="row-head-right">
          {viewAll && <Link to={viewAll} className="text-link">Tout voir <ArrowRight size={15} /></Link>}
          <div className="rail-arrows">
            <button onClick={() => scroll(-1)} aria-label="Précédent"><ChevronLeft size={18} /></button>
            <button onClick={() => scroll(1)} aria-label="Suivant"><ChevronRight size={18} /></button>
          </div>
        </div>
      </div>
      <div className={`media-rail ${ranked ? 'is-ranked' : ''}`} ref={railRef}>
        {items.map((item, i) => (
          <MediaCard key={`${item.id}-${i}`} item={item} type={type} wide={wide} rank={ranked ? i + 1 : null} />
        ))}
      </div>
    </section>
  );
}
