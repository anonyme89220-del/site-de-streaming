import { useEffect, useMemo, useState } from 'react';
import { resolveLogo } from '../lib/logos';
import { assetUrl } from '../lib/site';

/**
 * Logo de chaîne : image réelle si disponible, sinon badge typographique
 * aux couleurs de la marque. Bascule automatique si l'image échoue (404, hotlink).
 */
export default function ChannelLogo({ channel, size = 'md', className = '' }) {
  const info = useMemo(() => resolveLogo(channel), [channel]);
  const [failed, setFailed] = useState(false);

  useEffect(() => setFailed(false), [channel?.slug]);

  const showImg = info.src && !failed;

  return (
    <div
      className={`ch-logo ch-logo--${size} ${showImg ? 'has-img' : 'has-badge'} ${className}`}
      style={
        showImg
          ? undefined
          : { '--c1': info.theme.from, '--c2': info.theme.to }
      }
    >
      {showImg ? (
        // chemin local (/logos/…) → préfixe du site ; URL distante → telle quelle.
        <img src={/^https?:/.test(info.src) ? info.src : assetUrl(info.src)} alt="" loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <span className="ch-badge" aria-hidden="true">
          {info.initials}
        </span>
      )}
    </div>
  );
}
