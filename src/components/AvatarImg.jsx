import { useState } from 'react';
import { avatarSrc } from '../lib/site';

/**
 * Avatar de profil, avec repli digne.
 *
 * Un identifiant stocké peut ne plus correspondre à aucun fichier (profil importé
 * à la main, miroir incomplet, base régénérée) : <img> affichait alors le glyphe
 * « image cassée » au milieu de la tuile. Ici on retombe sur les initiales du
 * profil dans un disque doré — la tuile reste lisible et cliquable.
 */
export default function AvatarImg({ id, name = '', size = 144, className = '', alt = '' }) {
  const [broken, setBroken] = useState(false);
  const src = avatarSrc(id) || (/^https?:/.test(id || '') ? id : null);

  // ⚠ La bascule d'état doit précéder tout retour anticipé (règle des hooks).
  if (!src || broken) {
    const initials = String(name).trim().replace(/[^\p{L}\p{N}]/gu, '').slice(0, 2).toUpperCase() || '?';
    return (
      <span
        className={`av-fallback ${className}`}
        style={{ width: size, height: size, fontSize: Math.max(11, Math.round(size * 0.34)) }}
        aria-hidden="true"
      >
        {initials}
      </span>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      loading="lazy"
      className={className}
      onError={() => setBroken(true)}
    />
  );
}
