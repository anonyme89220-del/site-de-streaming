/* Montage de l'annonce : les bandes tournées par scripts/teaser.mjs + les cartes +
   la voix off, tout recollé en un seul MP4 (1280x720, 30 i/s, H.264 + AAC).

   Chaque plan est taillé dans sa bande : le départ de la coupe (prise) est choisi
   pour tomber sur l'image pleine, jamais sur le chargement.

   Usage : node scripts/teaser-montage.mjs [--voix dossier] [--sortie fichier] [--sans-zoom]  */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const RACINE = new URL('..', import.meta.url).pathname;
const DOSSIER = join(RACINE, 'capture', 'teaser');
const VIDS = join(DOSSIER, 'vids');
const CARTES = join(DOSSIER, 'cartes');
const VOIX = argvVal('--voix') || join(RACINE, 'sortie', 'teaser', 'voix');
const SORTIE = argvVal('--sortie') || join(RACINE, 'sortie', 'orion-annonce.mp4');
const AVEC_ZOOM = !process.argv.includes('--sans-zoom');
const FFMPEG = process.env.FFMPEG
  || (existsSync('/home/user/outils/node_modules/ffmpeg-static/ffmpeg')
    ? '/home/user/outils/node_modules/ffmpeg-static/ffmpeg' : 'ffmpeg');

const LARGEUR = 1280; const HAUTEUR = 720; const IPS = 30;

/* Départs de coupe (s dans la bande filmée) — réglés après visionnage des bandes. */
const PRISES = JSON.parse(process.env.PRISES_JSON || '{}');

/* Voix off : départ dans la vidéo (s) — calé sur ce qui est à l'écran. */
const VOIX_CALAGE = JSON.parse(process.env.VOIX_JSON || '[]');

function argvVal(drapeau) { const i = process.argv.indexOf(drapeau); return i > 0 ? process.argv[i + 1] : null; }

/* ffmpeg -i ne marche que pour lire l'en-tête : il sort en erreur (aucune sortie),
   et c'est dans son stderr que se trouve la durée. */
function lireDuree(chemin) {
  let stderr = '';
  try { execFileSync(FFMPEG, ['-hide_banner', '-i', chemin], { stdio: ['ignore', 'ignore', 'pipe'] }); }
  catch (e) { stderr = String(e.stderr || ''); }
  const m = stderr.match(/Duration:\s(\d+):(\d+):([\d.]+)/);
  return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : 0;
}

const minutage = JSON.parse(readFileSync(join(DOSSIER, 'plan.json'), 'utf8'));

/* ------------------------------------------------------------- entrées */
const entrees = [];   // { fichier, duree, carte, prise, id }
for (const plan of minutage.plans) {
  if (plan.carte) {
    const fichier = join(CARTES, `carte-${plan.carte}.png`);
    if (!existsSync(fichier)) throw new Error(`carte manquante : ${fichier}`);
    entrees.push({ fichier, duree: plan.duree, carte: true, id: plan.carte });
  } else {
    const dossier = readdirSync(VIDS);
    const trouve = dossier.find((f) => f.endsWith(`-${plan.id}.webm`));
    if (!trouve) { console.log(`  ⚠ plan absent du tournage : ${plan.id}`); continue; }
    const chemin = join(VIDS, trouve);
    const dispo = lireDuree(chemin);
    const prise = Math.max(0, Math.min(PRISES[plan.id] ?? 2.5, Math.max(0, dispo - plan.duree - 0.3)));
    entrees.push({ fichier: chemin, duree: plan.duree, prise, id: plan.id, dispo });
  }
}

const total = entrees.reduce((s, e) => s + e.duree, 0);
console.log(`${entrees.length} segments · ${total.toFixed(1)} s de vidéo`);

/* ------------------------------------------------------------- filtre vidéo */
const entreesFfmpeg = [];
const filtres = [];
entrees.forEach((e, i) => {
  if (e.carte) {
    // Une carte est une IMAGE : on n'en fait PAS une boucle quand zoompan s'en
    // charge (sinon zoompan duplique chaque image de la boucle et le segment
    // enfle jusqu'à avaler tout le montage).
    if (AVEC_ZOOM) entreesFfmpeg.push('-i', e.fichier);
    else entreesFfmpeg.push('-loop', '1', '-framerate', String(IPS), '-t', String(e.duree), '-i', e.fichier);
  } else {
    entreesFfmpeg.push('-ss', String(e.prise), '-t', String(e.duree), '-i', e.fichier);
  }
});

entrees.forEach((e, i) => {
  const chaine = [];
  if (e.carte && AVEC_ZOOM) {
    const images = Math.round(e.duree * IPS);
    chaine.push(`scale=${LARGEUR * 2}:${HAUTEUR * 2}`);
    chaine.push(`zoompan=z='min(zoom+0.0006,1.05)':d=${images}:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=${LARGEUR}x${HAUTEUR}:fps=${IPS}`);
    chaine.push('trim=duration=' + e.duree.toFixed(2), 'setpts=PTS-STARTPTS');
  } else {
    chaine.push(`fps=${IPS}`);
    chaine.push(`scale=${LARGEUR}:${HAUTEUR}:force_original_aspect_ratio=decrease`);
    chaine.push(`pad=${LARGEUR}:${HAUTEUR}:(ow-iw)/2:(oh-ih)/2:color=0x05060a`);
  }
  chaine.push('setsar=1', 'format=yuv420p');
  if (i === 0) chaine.push(`fade=t=in:st=0:d=0.5`);
  if (i === entrees.length - 1) chaine.push(`fade=t=out:st=${(e.duree - 0.8).toFixed(2)}:d=0.8`);
  filtres.push(`[${i}:v]${chaine.join(',')}[v${i}]`);
});

const concatIn = entrees.map((_, i) => `[v${i}]`).join('');
filtres.push(`${concatIn}concat=n=${entrees.length}:v=1:a=0[vbrut]`);
filtres.push(`[vbrut]fps=${IPS},format=yuv420p[vout]`);

/* ------------------------------------------------------------- piste son */
const clips = (VOIX_CALAGE || []).filter((c) => existsSync(join(VOIX, c.fichier)));
if (clips.length) {
  filtres.push(`anullsrc=r=44100:cl=stereo,atrim=0:${total.toFixed(2)}[silence]`);
  clips.forEach((c, i) => {
    entreesFfmpeg.push('-i', join(VOIX, c.fichier));
    const idx = entrees.length + i;
    const ms = Math.round(c.depart * 1000);
    filtres.push(`[${idx}:a]aresample=44100,aformat=channel_layouts=stereo,adelay=${ms}|${ms}[a${i}]`);
  });
  filtres.push(`[silence]${clips.map((_, i) => `[a${i}]`).join('')}amix=inputs=${clips.length + 1}:duration=first:normalize=0[aout]`);
} else {
  console.log('  ⚠ pas de voix off trouvée dans', VOIX, '→ vidéo muette');
  filtres.push(`anullsrc=r=44100:cl=stereo,atrim=0:${total.toFixed(2)}[aout]`);
}

mkdirSync(join(RACINE, 'sortie'), { recursive: true });
const sortieFiltre = join(DOSSIER, 'montage.filter');
writeFileSync(sortieFiltre, filtres.join(';\n'));

const commande = [FFMPEG, '-hide_banner', '-y', ...entreesFfmpeg,
  '-filter_complex_script', sortieFiltre,
  '-map', '[vout]', '-map', '[aout]',
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p',
  '-r', String(IPS), '-g', String(IPS * 2),
  '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-ac', '2',
  '-movflags', '+faststart', '-shortest', SORTIE];

console.log(`→ assemblage de ${entrees.length} segments…`);
execFileSync(commande[0], commande.slice(1), { stdio: ['ignore', 'ignore', 'pipe'], maxBuffer: 64e6 });
console.log(`✓ ${SORTIE} · ${(statSync(SORTIE).size / 1048576).toFixed(1)} Mo`);
