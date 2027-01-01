import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Images } from 'lucide-react';
import { assetUrl } from '../lib/site';

const COMBIEN = 10;

/** Le dernier tiers de ses propres images publiées, en travers de l'accueil :
 *  c'est ce que la galerie a de plus personnel, et ça reste un simple lien. */
export default function GalleryStrip() {
  const [items, setItems] = useState(null);

  useEffect(() => {
    let alive = true;
    // Chemin relatif à la base du site : une URL absolue casserait le site de projet.
    fetch(assetUrl('data/gallery.json'), { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`http ${r.status}`))))
      .then((d) => {
        if (!alive) return;
        const liste = [...(d.items || [])].sort((a, b) => String(b.added || '').localeCompare(String(a.added || '')));
        setItems({ total: liste.length, recents: liste.slice(0, COMBIEN) });
      })
      .catch(() => alive && setItems(null));
    return () => { alive = false; };
  }, []);

  if (!items || !items.total) return null;

  return (
    <section className="yl-gal" aria-label="Vos dernières images publiées">
      <div className="yl-gal-head">
        <h2 className="rail-title">Tout juste ajouté</h2>
        <Link className="yl-gal-more" to="/galerie">
          <Images size={14} /> {items.total.toLocaleString('fr-FR')} images à vous
        </Link>
      </div>
      <ul className="yl-gal-rail">
        {items.recents.map((it) => (
          <li key={it.file}>
            <Link to="/galerie" title={it.name || it.file}>
              <img src={assetUrl(it.src || `images/${it.file}`)} alt="" loading="lazy" width="72" height="72" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
