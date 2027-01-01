import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CloudUpload, Images, KeyRound, Link2, Loader2, Lock, ShieldAlert, UploadCloud, X } from 'lucide-react';
import { GALLERY } from '../config';
import {
  chunk, commitFiles, encodeImage, fileToBase64, formatBytes, mergeManifest, normalizeImageUrl, parseUrlList,
  readRepoFile, repoSize, sha256, slugify, textToBase64,
} from '../lib/gallery';

const TOKEN_KEY = 'orion.gallery.token';

const stamped = (list) => list.map((it) => ({ ...it, added: it.added || new Date().toISOString() }));

/**
 * Page d'ajout de la galerie — absente du menu, atteinte par la page Galerie.
 * Elle ne vaut que par le jeton GitHub saisi ici : le mot de passe est un filtre
 * contre les curieux, pas une barrière (le code du site est public).
 */
export default function GalleryAdmin() {
  const [pass, setPass] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [token, setToken] = useState(() => {
    try { return sessionStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; }
  });
  const [target, setTarget] = useState({ ...GALLERY });
  const [mode, setMode] = useState('fichiers');
  const [linksText, setLinksText] = useState('');
  const [queue, setQueue] = useState([]);
  const [done, setDone] = useState({ label: '', done: 0, total: 0 });
  const [busy, setBusy] = useState('');
  const [log, setLog] = useState([]);
  const [error, setError] = useState('');
  const [budget, setBudget] = useState(null);
  const fileRef = useRef(null);
  const dirRef = useRef(null);

  const say = useCallback((line) => setLog((l) => [...l.slice(-400), line]), []);
  const kept = useMemo(() => queue.filter(Boolean), [queue]);
  const locals = useMemo(() => kept.filter((q) => !q.remote), [kept]);
  const remotes = useMemo(() => kept.filter((q) => q.remote), [kept]);
  const inBytes = useMemo(() => queue.reduce((s, q) => s + (q?.before || 0), 0), [queue]);
  const outBytes = useMemo(() => queue.reduce((s, q) => s + (q?.blob?.size || 0), 0), [queue]);
  const t = token.trim();

  const rememberToken = (v) => {
    setToken(v);
    try {
      if (v) sessionStorage.setItem(TOKEN_KEY, v);
      else sessionStorage.removeItem(TOKEN_KEY);
    } catch { /* navigation privée : en mémoire seulement */ }
  };

  useEffect(() => {
    if (!unlocked || !t) { setBudget(null); return; }
    let alive = true;
    repoSize({ token: t, owner: target.owner, repo: target.repo })
      .then((b) => alive && setBudget(b))
      .catch((e) => alive && setBudget({ mb: 0, error: e.message }));
    return () => { alive = false; };
  }, [unlocked, t, target.owner, target.repo]);

  const tryPass = async (e) => {
    e.preventDefault();
    if ((await sha256(pass)) === GALLERY.passHash) { setUnlocked(true); setError(''); }
    else { setUnlocked(false); setError('Mot de passe incorrect.'); }
  };

  const addFiles = (fileList) => {
    const files = [...fileList].filter((f) => /^image\//.test(f.type) || /\.(png|jpe?g|webp|gif|avif)$/i.test(f.name));
    if (!files.length) { setError('Aucune image reconnue dans cette sélection.'); return; }
    setError('');
    const taken = new Set(queue.map((q) => q?.file).filter(Boolean));
    const fresh = files.map((f) => ({
      before: f.size,
      origin: f,
      name: f.name.replace(/\.[a-z0-9]+$/i, ''),
      slug: slugify(f.name, taken),
    }));
    setQueue((q) => [...q, ...fresh]);
    say(`${files.length} fichier(s) ajouté(s) à la file (${formatBytes(files.reduce((s, f) => s + f.size, 0))}).`);
  };

  const addLinks = () => {
    const taken = new Set(queue.map((q) => q?.file).filter(Boolean));
    const found = parseUrlList(linksText, taken);
    // On compte les lignes sans lien exploitable — pas les mots d'une phrase collée là par erreur.
    const dropped = linksText.split('\n').map((l) => l.trim()).filter(Boolean)
      .filter((l) => !l.split(/[,;\s]+/).some((p2) => normalizeImageUrl(p2))).length;
    if (!found.length) { setError('Aucun lien exploitable (il faut http:// ou https://).'); return; }
    setError('');
    setQueue((q) => [...q, ...found]);
    setLinksText('');
    say(`${found.length} lien(s) ajouté(s)${dropped > 0 ? `, ${dropped} ligne(s) ignorée(s)` : ''} — 0 octet de plus dans le dépôt.`);
  };

  const prepare = async () => {
    if (!locals.length) return;
    setBusy('préparation');
    setError('');
    let i = 0;
    let skipped = 0;
    // On compte localement : setQueue fabrique de nouveaux objets, le tableau « kept »
    // de cette closure reste celui d'avant (d'où un compteur qui affichait 0).
    let ready = locals.filter((x) => x.blob).length;
    for (const item of locals) {
      i += 1;
      setDone({ label: 'retraitement', done: i, total: locals.length });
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

  const publish = async () => {
    const ready = locals.filter((q) => q.blob);
    if (!ready.length && !remotes.length) { setError('Rien à publier : ajoutez des fichiers (puis retraitez) ou des liens.'); return; }
    if (!t) { setError('Jeton GitHub requis pour écrire dans le dépôt.'); return; }
    if (budget && !budget.error && budget.mb + outBytes / 1048576 > budget.hardLimit) {
      setError(`Envoi refusé : le dépôt passerait au-dessus de ${budget.hardLimit} Mo.`);
      return;
    }
    setBusy('envoi');
    setError('');
    const { owner, repo, branch, folder, manifest, batchSize } = target;
    try {
      const items = [
        ...ready.map((q) => ({
          file: q.file, src: `${folder}/${q.file}`, name: q.name,
          width: q.width, height: q.height, bytes: q.blob.size,
        })),
        ...remotes.map((q) => ({ file: q.file, src: q.src, name: q.name, remote: true })),
      ];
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
          onNote: say,
        });
        say(`commit ${String(sha).slice(0, 7)} · ${group.length} image(s) · lot ${b + 1}/${batches.length}`);
      }
      const oldText = await readRepoFile({ token: t, owner, repo, branch, path: manifest });
      const old = oldText ? JSON.parse(oldText) : { items: [] };
      const next = mergeManifest(old, stamped(items));
      await commitFiles({
        token: t, owner, repo, branch,
        message: `galerie: manifeste (${next.count} images)`,
        entries: [{ path: manifest, base64: textToBase64(JSON.stringify(next, null, 1)) }],
        onNote: say,
      });
      say(`✓ manifeste publié : ${next.count} image(s). Visible par tous sur /galerie.`);
      say('Patience : GitHub Pages sert l’ancienne liste jusqu’à 10 minutes après la publication. Si la galerie semble inchangée, rouvrez-la avec « ?v=1 » à la fin de l’adresse.');
      if (remotes.length) say(`Dont ${remotes.length} image(s) hébergée(s) ailleurs : rien de plus dans le dépôt.`);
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
            Cette page n’est listée nulle part sauf dans la galerie. Le mot de passe filtre les curieux,
            rien de plus : le code du site est public et se lit dans le navigateur. La seule vraie
            protection est le jeton GitHub, saisi ici, jamais enregistré sur le disque.
          </p>
          <label className="gal-field">
            <KeyRound size={15} />
            <input type="password" value={pass} onChange={(e) => setPass(e.target.value)}
              placeholder="Mot de passe de la zone d’ajout" autoComplete="current-password" />
          </label>
          {error && <p className="gal-error">{error}</p>}
          <button className="btn btn-primary" type="submit"><Lock size={16} /> Ouvrir</button>
        </form>
      </div>
    );
  }

  const pct = done.total ? Math.round((done.done / done.total) * 100) : 0;
  const willAdd = outBytes / 1048576;
  const projected = budget && !budget.error ? budget.mb + willAdd : null;

  return (
    <div className="page gallery-admin">
      <div className="page-head">
        <div>
          <span className="section-eyebrow"><Images size={12} /> Zone d’ajout</span>
          <h1 className="page-title">Galerie — ajout en masse</h1>
          <p className="page-count">
            Soit vos fichiers (redimensionnés et recomprimés ici, puis écrits dans le dépôt), soit des
            liens depuis un autre hébergeur (rien n’est stocké ici). Dans les deux cas, tout le monde
            voit le résultat sur <Link to="/galerie">la page Galerie</Link>.
          </p>
        </div>
      </div>

      <div className="gal-warn">
        <ShieldAlert size={17} />
        <p>
          Un jeton GitHub permet d’écrire dans le dépôt : prenez-le à portée <em>Contents : Read and
          write</em> sur ce dépôt seul, et <strong>révoquez-le</strong> ensuite. Il ne reste que dans cet
          onglet, jamais dans le site ni dans le dépôt.
        </p>
      </div>

      <div className="gal-grid2">
        <section className="gal-card">
          <h2>Place disponible</h2>
          {!t && <p className="gal-note">Saisissez le jeton pour lire la taille réelle du dépôt.</p>}
          {budget && budget.error && <p className="gal-error"><AlertTriangle size={15} /> {budget.error}</p>}
          {budget && !budget.error && (
            <>
              <p className="gal-note">
                Dépôt actuel : <strong>{budget.mb.toFixed(1)} Mo</strong> · cette sélection ajouterait{' '}
                <strong>{willAdd.toFixed(1)} Mo</strong> · total prévu{' '}
                <strong>{projected.toFixed(1)} Mo</strong> sur {budget.limitWarn} Mo d’alerte.
              </p>
              <div className="gal-meter" role="img" aria-label={`Dépôt à ${projected.toFixed(0)} Mo sur ${budget.limitWarn} Mo`}>
                <span style={{ width: `${Math.min(100, (projected / budget.limitWarn) * 100).toFixed(1)}%` }} />
              </div>
              {projected > budget.limitWarn && (
                <p className="gal-error"><AlertTriangle size={15} /> Au-delà de {budget.limitWarn} Mo, GitHub affiche une alerte de taille. Utilisez le mode « depuis des liens » pour ne rien ajouter ici.</p>
              )}
            </>
          )}
        </section>

        <section className="gal-card">
          <h2>Dépôt et rendu</h2>
          <label className="gal-field"><span>Compte</span>
            <input value={target.owner} onChange={(e) => setTarget({ ...target, owner: e.target.value })} /></label>
          <label className="gal-field"><span>Dépôt</span>
            <input value={target.repo} onChange={(e) => setTarget({ ...target, repo: e.target.value })} /></label>
          <label className="gal-field"><span>Branche servie</span>
            <input value={target.branch} onChange={(e) => setTarget({ ...target, branch: e.target.value })} /></label>
          <label className="gal-field"><span>Dossier public</span>
            <input value={target.folder} onChange={(e) => setTarget({ ...target, folder: e.target.value.replace(/^\/|\/$/g, '') })} /></label>
          <label className="gal-field"><span>Côté max (px)</span>
            <input type="number" min="160" max="2000" value={target.maxSide}
              onChange={(e) => setTarget({ ...target, maxSide: Number(e.target.value) || GALLERY.maxSide })} /></label>
          <label className="gal-field"><span>Qualité WebP ({target.quality.toFixed(2)})</span>
            <input type="range" min="0.5" max="0.95" step="0.01" value={target.quality}
              onChange={(e) => setTarget({ ...target, quality: Number(e.target.value) })} /></label>
          <label className="gal-field"><span>Images par commit</span>
            <input type="number" min="1" max="100" value={target.batchSize}
              onChange={(e) => setTarget({ ...target, batchSize: Number(e.target.value) || GALLERY.batchSize })} /></label>
        </section>

        <section className="gal-card gal-card-wide">
          <h2>Images à publier</h2>
          <div className="gal-tabs" role="tablist">
            <button className={`gal-tab-btn${mode === 'fichiers' ? ' is-on' : ''}`} role="tab" aria-selected={mode === 'fichiers'}
              type="button" onClick={() => setMode('fichiers')}><UploadCloud size={15} /> Depuis mon ordinateur</button>
            <button className={`gal-tab-btn${mode === 'liens' ? ' is-on' : ''}`} role="tab" aria-selected={mode === 'liens'}
              type="button" onClick={() => setMode('liens')}><Link2 size={15} /> Depuis des liens</button>
          </div>

          {mode === 'fichiers' ? (
            <>
              <div className="gal-pick">
                <input ref={fileRef} type="file" accept="image/*" multiple hidden
                  onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
                <input ref={dirRef} type="file" accept="image/*" multiple hidden webkitdirectory="" directory=""
                  onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
                <button className="btn btn-primary" type="button" onClick={() => fileRef.current?.click()} disabled={!!busy}>
                  <UploadCloud size={16} /> Ajouter des fichiers
                </button>
                <button className="btn btn-ghost" type="button" onClick={() => dirRef.current?.click()} disabled={!!busy}>
                  <CloudUpload size={16} /> Ajouter un dossier entier
                </button>
              </div>
              <p className="gal-note">
                {locals.length === 0
                  ? 'Rien de sélectionné. Un dossier de 1340 images se charge d’un seul clic avec le bouton de droite.'
                  : `${locals.length} fichier(s) en file · ${formatBytes(inBytes)} à l’origine${outBytes ? ` → ${formatBytes(outBytes)} après retraitement (−${Math.max(0, Math.round((1 - outBytes / inBytes) * 100))} %)` : ''}.`}
              </p>
              {!!locals.length && (
                <div className="gal-actions">
                  <button className="btn btn-primary" type="button" onClick={prepare} disabled={!!busy}>
                    {busy === 'préparation' ? <Loader2 size={16} className="spin" /> : <Images size={16} />}
                    {busy === 'préparation' ? 'Retraitement…' : 'Retraiter (redimensionner + WebP)'}
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              <label className="gal-field gal-field-col">
                <span>Un lien par ligne — Drive, Dropbox, GitHub, ou une adresse directe</span>
                <textarea rows={6} value={linksText} onChange={(e) => setLinksText(e.target.value)}
                  placeholder={'https://drive.google.com/file/d/1AbC…/view\nhttps://www.dropbox.com/s/abcd/photo.jpg?dl=0\nhttps://exemple.fr/affiches/film-1.webp'} />
              </label>
              <div className="gal-actions">
                <button className="btn btn-primary" type="button" onClick={addLinks} disabled={!!busy || !linksText.trim()}>
                  <Link2 size={16} /> Ajouter les liens
                </button>
              </div>
              <p className="gal-note">
                Les liens ne pèsent que quelques octets dans le dépôt : seul le fichier de liste change.
                {remotes.length > 0 ? ` ${remotes.length} lien(s) déjà en file.` : ''}
              </p>
            </>
          )}

          {!!kept.length && (
            <>
              <div className="gal-actions">
                <button className="btn btn-primary" type="button" onClick={publish}
                  disabled={!!busy || (!locals.some((q) => q.blob) && !remotes.length)}>
                  {busy === 'envoi' ? <Loader2 size={16} className="spin" /> : <CloudUpload size={16} />}
                  {busy === 'envoi' ? 'Envoi en cours…' : 'Publier sur le dépôt'}
                </button>
                <button className="btn btn-ghost" type="button" disabled={!!busy} onClick={() => { setQueue([]); setLog([]); }}>
                  <X size={16} /> Vider la file
                </button>
              </div>
              <p className="gal-note">
                {`${kept.length} entrée(s) en file : ${locals.filter((q) => q.blob).length} image(s) à envoyer, ${remotes.length} lien(s) externe(s).`}
              </p>
            </>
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
          <h2>Jeton GitHub</h2>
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
          <h2>Journal</h2>
          <div className="gal-log">
            {log.length === 0 ? <span>Rien pour l’instant.</span> : log.map((l, i) => <div key={`${i}-${l.slice(0, 12)}`}>{l}</div>)}
          </div>
        </section>
      </div>
    </div>
  );
}
