import { Link } from 'react-router-dom';
import { Play, Star, Radio } from 'lucide-react';
import ChannelLogo from './ChannelLogo';
import { resolveLogo } from '../lib/logos';
import { useLibrary } from '../context/LibraryContext';

/** Tuile chaîne : logo réel (ou badge de marque), nom, thème, direct. */
export default function ChannelCard({ channel, active = false, variant = 'tile' }) {
  const { isChannelFav, toggleChannel } = useLibrary();
  const fav = isChannelFav(channel.slug);
  const { theme, kind } = resolveLogo(channel);

  return (
    <Link
      to={`/tv/watch/${channel.slug}`}
      className={`ch-card ch-card--${variant} ${active ? 'is-active' : ''} ${kind === 'real' ? 'is-real' : 'is-badge'}`}
      style={{ '--c1': theme.from, '--c2': theme.to }}
      title={`${channel.name}${channel.country ? ` · ${channel.country}` : ''}`}
    >
      <div className="ch-tile">
        <span className="ch-tile-sheen" aria-hidden="true" />
        <ChannelLogo channel={channel} size={variant === 'mini' ? 'sm' : 'md'} />
        <span className="ch-live"><i />{channel.country === 'France' ? 'FRANCE' : 'DIRECT'}</span>
        <span className="ch-open" aria-hidden="true"><Play size={13} fill="currentColor" /></span>
      </div>

      <div className="ch-body">
        <strong className="ch-name">{channel.name}</strong>
        <span className="ch-meta">
          <Radio size={10} /> {channel.category || 'Généraliste'}
          {channel.country ? <em>· {channel.country}</em> : null}
        </span>
      </div>

      <button
        type="button"
        className={`ch-star ${fav ? 'is-on' : ''}`}
        aria-pressed={fav}
        aria-label={fav ? 'Retirer des chaînes favorites' : 'Ajouter aux chaînes favorites'}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleChannel(channel); }}
      >
        <Star size={13} fill={fav ? 'currentColor' : 'none'} />
      </button>
    </Link>
  );
}
