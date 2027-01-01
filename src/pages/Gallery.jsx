import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Images, Loader2, Lock } from 'lucide-react';
import { assetUrl } from '../lib/site';
import { formatBytes } from '../lib/gallery';

/**
 * Galerie publique : ce que tout visiteur voit des images publiées depuis
 * /maj-galerie. La liste vient de data/gallery.json, servi par Pages au même
 * titre que les avatars — donc accessible à tout le monde, sans serveur.
 */
// Une image peut vivre hors du dépôt (Drive, Dropbox…) : on garde alors son adresse telle quelle.
const srcOf = (it) => (/^https?:\//.test(it.src || '') ? it.src : assetUrl(it.src || `images/${it.file}`));

export default function Gallery() {
  const [items, setItems] = useState(null);
  const [updated, setUpdated] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    fetch(assetUrl('data/gallery.json'), { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((data) => {
        if (!alive) return;
        setItems(data?.items || []);
        setUpdated(data?.updated || '');
      })
      .catch((e) => alive && setError(String(e.message || e)));
    return () => { alive = false; };
  }, []);

const total = items?.reduce((s, it) => s + (it.bytes || 0), 0) || 0;

  return (
    <div className="page gallery-page">
      <div className="page-head">
        <div>
          <span className="section-eyebrow"><Images size={12} /> Galerie</span>
          <h1 className="page-title">Galerie</h1>
          <p className="page-count">
            {items === null && !error && 'Lecture de la galerie…'}
            {error && 'Galerie indisponible pour le moment.'}
            {items && (items.length
              ? `${items.length} image${items.length > 1 ? 's' : ''} · ${formatBytes(total)}${updated ? ` · dernière publication le ${new Date(updated).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}`
              : 'Aucune image publiée pour l’instant.')}
          </p>
        </div>
        <Link className="gal-open-admin" to="/maj-galerie"><Lock size={13} /> Zone d’ajout</Link>
      </div>

      {items === null && !error && (
        <div className="catalog-loading"><Loader2 size={18} className="spin" /> Ouverture de la galerie…</div>
      )}

      {error && <div className="gallery-empty"><Lock size={20} /> Impossible de lire la liste des images ({error}).</div>}

      {items && items.length === 0 && (
        <div className="gallery-empty"><Images size={20} /> Le dépôt ne contient encore aucune image publiée.</div>
      )}

      {items && items.length > 0 && (
        <div className="gal-grid">
          {items.map((it) => (
            <figure key={it.file} className="gal-item">
              <img
                src={srcOf(it)}
                alt={it.name || it.file}
                loading="lazy"
                decoding="async"
                width={it.width || undefined}
                height={it.height || undefined}
              />
              <figcaption title={it.name || it.file}>{it.name || it.file}</figcaption>
            </figure>
          ))}
        </div>
      )}
    </div>
  );
}
