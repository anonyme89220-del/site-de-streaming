import { useCallback, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Images, KeyRound, Loader2, Lock, ShieldAlert, UploadCloud, X } from 'lucide-react';
import { GALLERY } from '../config';
import {
  chunk, commitFiles, encodeImage, fileToBase64, formatBytes, mergeManifest, readRepoFile, sha256, slugify, textToBase64,
} from '../lib/gallery';

const TOKEN_KEY = 'orion.gallery.token';

const newItems = (list) => list.map((it) => ({ ...it, added: new Date().toISOString() }));

/**
 * Page d'ajout de la galerie — volontairement absente du menu et du pied de page
 * « public ». Elle ne vaut que par le jeton GitHub que l'on saisit ici : le mot
 * de passe n'est qu'un filtre contre les curieux, pas une barrière.
 */
export default function GalleryAdmin() {
  const [pass, setPass] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [token, setToken] = useState(() => {
    try { return sessionStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; }
  });
  const [target, setTarget] = useState({ ...GALLERY });
  const [queue, setQueue] = useState([]);
  const [done, setDone] = useState({ label: '', done: 0, total: 0 });
  const [busy, setBusy] = useState('');
  const [log, setLog] = useState([]);
  const [error, setError] = useState('');
  const dirRef = useRef(null);
  const fileRef = useRef(null);

  const say = useCallback((line) => setLog((l) => [...l.slice(-400), line]), []);

  const kept = useMemo(() => queue.filter(Boolean), [queue]);
  const inBytes = useMemo(() => queue.reduce((s, q) => s + (q?.before || 0), 0), [queue]);
  const outBytes = useMemo(() => queue.reduce((s, q) => s + (q?.blob?.size || 0), 0), [queue]);

  const rememberToken = (v) => {
    setToken(v);
    try {
      if (v) sessionStorage.setItem(TOKEN_KEY, v);
      else sessionStorage.removeItem(TOKEN_KEY);
    } catch { /* navigation privée : on garde juste en mémoire */ }
  };

  const tryPass = async (e) => {
    e.preventDefault();
    const h = await sha256(pass);
    if (h === GALLERY.passHash) {
      setUnlocked(true);
      setError('');
    } else {
      setUnlocked(false);
      setError('Mot de passe incorrect.');
    }
  };

  /** Sélection : « Ajouter des fichiers » ou tout un dossier d'un coup. */
  const addFiles = async (fileList) => {
    const files = [...fileList].filter((f) => /^image\//.test(f.type) || /\.(png|jpe?g|webp|gif|avif)$/i.test(f.name));
    if (!files.length) { setError('Aucune image reconnue dans cette sélection.'); return; }
    setError('');
    setBusy('lecture');
    const taken = new Set(queue.map((q) => q?.file));
    const fresh = files.map((f) => ({
      before: f.size,
      origin: f,
      name: f.name.replace(/\.[a-z0-9]+$/i, ''),
      slug: slugify(f.name, taken),
    }));
    setQueue((q) => [...q, ...fresh]);
    setBusy('');
    say(`${files.length} fichier(s) ajouté(s) à la file (${formatBytes(files.reduce((s, f) => s + f.size, 0))}).`);
  };

  /** Retraitement : redimensionne + WebP, pour que 1340 images restent digeste dans le dépôt. */
  const prepare = async () => {
    if (!kept.length) return;
    setBusy('préparation');
    setError('');
    let i = 0;
    let skipped = 0;
    // On compte localement : setQueue fabrique de nouveaux objets, le tableau
    // « kept » de cette closure reste celui d'avant l'envoi (d'où un compteur à 0).
    let ready = kept.filter((x) => x.blob).length;
    for (const item of kept) {
      i += 1;
      setDone({ label: 'retraitement', done: i, total: kept.length });
      if (item.blob) continue;
      try {
        const out = await encodeImage(item.origin, { maxSide: target.maxSide, quality: target.quality });
        const file = `${item.slug}.${out.ext}`;
        setQueue((q) => q.map((x) => (x === item ? { ...x, blob: out.blob, file, width: out.width, height: out.height } : x)));
        ready += 1;
      } catch (err) {
        skipped += 1;
        say(`ignoré : ${item.origin.name} — ${err.message}`);
        setQueue((q) => q.map((x) => (x === item ? null : x)));
      }
    }
    setDone({ label: '', done: 0, total: 0 });
    setBusy('');
    say(`Prêt : ${ready} image(s) à envoyer${skipped ? `, ${skipped} ignorée(s)` : ''}.`);
  };

  /** Envoi par lots : un commit GitHub par lot, puis mise à jour du manifeste. */
  const publish = async () => {
    const ready = kept.filter((q) => q.blob);
    if (!ready.length) { setError('Rien à envoyer : cliquez d’abord sur « Retraiter ».'); return; }
    if (!token.trim()) { setError('Jeton GitHub requis pour écrire dans le dépôt.'); return; }
    setBusy('envoi');
    setError('');
    const { owner, repo, branch, folder, manifest, batchSize } = target;
    const t = token.trim();
    try {
      const items = ready.map((q) => ({
        file: q.file,
        src: `${folder}/${q.file}`,
        name: q.name,
        width: q.width,
        height: q.height,
        bytes: q.blob.size,
      }));
      const batches = chunk(ready, Math.max(1, Number(batchSize) || 40));
      let n = 0;
      for (const [b, group] of batches.entries()) {
        const entries = [];
        for (const q of group) {
          n += 1;
          setDone({ label: 'envoi', done: n, total: ready.length });
          entries.push({ path: `${folder}/${q.file}`, base64: await fileToBase64(q.blob) });
        }
        const sha = await commitFiles({
          token: t, owner, repo, branch,
          message: `galerie: ${group.length} image(s) (${b + 1}/${batches.length})`,
          entries,
          onProgress: null,
        });
        say(`commit ${String(sha).slice(0, 7)} · ${group.length} image(s) · lot ${b + 1}/${batches.length}`);
      }
      const oldText = await readRepoFile({ token: t, owner, repo, branch, path: manifest });
      const old = oldText ? JSON.parse(oldText) : { items: [] };
      const next = mergeManifest(old, newItems(items));
      await commitFiles({
        token: t, owner, repo, branch,
        message: `galerie: manifeste (${next.count} images)`,
        entries: [{ path: manifest, base64: textToBase64(JSON.stringify(next, null, 1)) }],
      });
      say(`✓ manifeste publié : ${next.count} image(s) au total. La page /galerie est à jour.`);
    } catch (err) {
      setError(err.message);
      say(`✗ ${err.message}`);
    } finally {
      setDone({ label: '', done: 0, total: 0 });
      setBusy('');
    }
  };

  if (!unlocked) {
    return (
      <div className="page gallery-admin">
        <form className="gal-gate" onSubmit={tryPass}>
          <span className="section-eyebrow"><Lock size={12} /> Zone privée</span>
          <h1 className="page-title">Ajout à la galerie</h1>
          <p className="gal-note">
            Cette page n’est pas listée dans le menu. Le mot de passe filtre les curieux,
            rien de plus : le code du site est public et se lit dans le navigateur.
            La seule vraie protection est le jeton GitHub, que vous saisissez ici et qui
            n’est jamais enregistré sur le disque.
          </p>
          <label className="gal-field">
            <KeyRound size={15} />
            <input
              type="password"
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              placeholder="Mot de passe de la zone d’ajout"
              autoComplete="current-password"
            />
          </label>
          {error && <p className="gal-error">{error}</p>}
          <button className="btn btn-primary" type="submit"><Lock size={16} /> Ouvrir</button>
        </form>
      </div>
    );
  }

  const pct = done.total ? Math.round((done.done / done.total) * 100) : 0;

  return (
    <div className="page gallery-admin">
      <div className="page-head">
        <div>
          <span className="section-eyebrow"><Images size={12} /> Zone d’ajout</span>
          <h1 className="page-title">Galerie — ajout en masse</h1>
          <p className="page-count">
            Sélectionnez vos images (jusqu’à plusieurs milliers d’un coup via le dossier),
            elles sont redimensionnées et recomprimées ici, puis publiées sur{' '}
            <strong>{target.owner}/{target.repo}</strong> branche <strong>{target.branch}</strong>.
            Les visiteurs les voient sur <Link to="/galerie">la page Galerie</Link>.
          </p>
        </div>
      </div>

      <div className="gal-warn">
        <ShieldAlert size={17} />
        <p>
          Un jeton GitHub donne le droit d’écrire dans le dépôt : ne le partagez pas, prenez-le
          à portée <em>Contents : Read and write</em> sur ce seul dépôt, et <strong>révoquez-le</strong> dès
          que vous n’en avez plus besoin. Il reste uniquement dans cet onglet (mémoire volatile),
          jamais dans le site ni dans le dépôt.
        </p>
      </div>

      <div className="gal-grid2">
        <section className="gal-card">
          <h2>1 · Dépôt et rendu</h2>
          <label className="gal-field"><span>Dépôt</span>
            <input value={target.repo} onChange={(e) => setTarget({ ...target, repo: e.target.value })} />
          </label>
          <label className="gal-field"><span>Compte</span>
            <input value={target.owner} onChange={(e) => setTarget({ ...target, owner: e.target.value })} />
          </label>
          <label className="gal-field"><span>Branche servie</span>
            <input value={target.branch} onChange={(e) => setTarget({ ...target, branch: e.target.value })} />
          </label>
          <label className="gal-field"><span>Dossier public</span>
            <input value={target.folder} onChange={(e) => setTarget({ ...target, folder: e.target.value.replace(/^\/|\/$/g, '') })} />
          </label>
          <label className="gal-field"><span>Côté max (px)</span>
            <input type="number" min="160" max="2000" value={target.maxSide}
              onChange={(e) => setTarget({ ...target, maxSide: Number(e.target.value) || GALLERY.maxSide })} />
          </label>
          <label className="gal-field"><span>Qualité WebP ({target.quality.toFixed(2)})</span>
            <input type="range" min="0.5" max="0.95" step="0.01" value={target.quality}
              onChange={(e) => setTarget({ ...target, quality: Number(e.target.value) })} />
          </label>
          <label className="gal-field"><span>Images par commit</span>
            <input type="number" min="1" max="100" value={target.batchSize}
              onChange={(e) => setTarget({ ...target, batchSize: Number(e.target.value) || GALLERY.batchSize })} />
          </label>
        </section>

        <section className="gal-card">
          <h2>2 · Images</h2>
          <div className="gal-pick">
            <input ref={fileRef} type="file" accept="image/*" multiple hidden
              onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
            <input ref={dirRef} type="file" accept="image/*" multiple hidden webkitdirectory="" directory=""
              onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
            <button className="btn btn-primary" type="button" onClick={() => fileRef.current?.click()} disabled={!!busy}>
              <UploadCloud size={16} /> Ajouter des fichiers
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => dirRef.current?.click()} disabled={!!busy}>
              <UploadCloud size={16} /> Ajouter un dossier entier
            </button>
            {queue.length > 0 && (
              <button className="btn btn-ghost" type="button" disabled={!!busy}
                onClick={() => { setQueue([]); setLog([]); }}>
                <X size={16} /> Vider la file
              </button>
            )}
          </div>
          <p className="gal-note">
            {queue.length === 0
              ? 'Rien de sélectionné. Un dossier entier de 1340 images se charge d’un seul clic.'
              : `${kept.length} image(s) en file · ${formatBytes(inBytes)} à l’origine${outBytes ? ` → ${formatBytes(outBytes)} après retraitement (−${Math.max(0, Math.round((1 - outBytes / inBytes) * 100))} %)` : ''}.`}
          </p>
          {!!kept.length && (
            <div className="gal-actions">
              <button className="btn btn-primary" type="button" onClick={prepare} disabled={!!busy}>
                {!busy && <Images size={16} />} {busy === 'préparation' ? <Loader2 size={16} className="spin" /> : null}
                {busy === 'préparation' ? 'Retraitement…' : 'Retraiter (redimensionner + WebP)'}
              </button>
              <button className="btn btn-ghost" type="button" onClick={publish} disabled={!!busy || !kept.some((q) => q.blob)}>
                {!busy && <UploadCloud size={16} />} {busy === 'envoi' ? <Loader2 size={16} className="spin" /> : null}
                {busy === 'envoi' ? 'Envoi en cours…' : 'Publier sur le dépôt'}
              </button>
            </div>
          )}
          {!!done.total && (
            <div className="gal-progress" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
              <div className="gal-progress-fill" style={{ width: `${pct}%` }} />
              <span>{done.label} · {done.done}/{done.total}</span>
            </div>
          )}
          {error && <p className="gal-error"><AlertTriangle size={15} /> {error}</p>}
        </section>

        <section className="gal-card">
          <h2>3 · Jeton GitHub</h2>
          <label className="gal-field">
            <KeyRound size={15} />
            <input type="password" value={token} onChange={(e) => rememberToken(e.target.value)}
              placeholder="github_pat_… ou ghp_…" autoComplete="off" spellCheck={false} />
          </label>
          <p className="gal-note">
            Portée requise : <em>Contents : Read and write</em> sur <strong>{target.owner}/{target.repo}</strong>.
            <br />
            <button className="gal-link" type="button" onClick={() => rememberToken('')}>Oublier le jeton de cet onglet</button>
          </p>
        </section>

        <section className="gal-card">
          <h2>4 · Journal</h2>
          <div className="gal-log">
            {log.length === 0 ? <span>Rien pour l’instant.</span> : log.map((l, i) => <div key={`${i}-${l.slice(0, 12)}`}>{l}</div>)}
          </div>
        </section>
      </div>
    </div>
  );
}
