import { Link } from 'react-router-dom';
import { Tv } from 'lucide-react';
import { channelLogo } from '../lib/fluxora';

export default function ChannelCard({ channel, featured = false }) {
  const logo = channelLogo(channel);
  return (
    <Link to={`/tv/watch/${channel.slug}`} className={`channel-card ${featured ? 'is-featured' : ''}`}>
      <div className="channel-logo">
        <img
          src={logo}
          alt=""
          loading="lazy"
          onError={(e) => {
            e.currentTarget.style.visibility = 'hidden';
            e.currentTarget.parentNode.classList.add('is-fallback');
          }}
        />
        <span className="channel-fallback"><Tv size={18} /></span>
      </div>
      <div className="channel-info">
        <strong className="channel-name">{channel.name}</strong>
        <span className="channel-cat">{channel.category || 'Généraliste'}{channel.country ? ` · ${channel.country}` : ''}</span>
      </div>
      <span className="channel-live"><i />EN DIRECT</span>
    </Link>
  );
}
