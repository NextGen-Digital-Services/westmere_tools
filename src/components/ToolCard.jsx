import { Link } from 'react-router-dom';
import { ArrowRight, Star } from 'lucide-react';
import { motion } from 'framer-motion';
import { ToolIcon } from './Icon';
import { getCanonicalToolUrl } from '../config/tools';
import { useApp } from '../context/AppContext';

export function ToolCard({ tool, index = 0 }) {
  const { favoriteToolIds, toggleFavoriteTool } = useApp();
  const isFav = favoriteToolIds.includes(tool.id);
  const catClass =
    tool.category === 'ai' ? 'cat-ai' : tool.category === 'convert' ? 'cat-convert' : '';
  const url = getCanonicalToolUrl(tool);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.2, delay: Math.min(index * 0.02, 0.2) }}
      style={{ height: '100%', position: 'relative' }}
    >
      <Link to={url} className="tool-card">
        <div className="tool-card-top">
          <div className={`tool-icon ${catClass}`}>
            <ToolIcon name={tool.icon} size={22} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {tool.status === 'needs-backend' && <span className="badge badge-warning">Needs backend</span>}
            {tool.status === 'needs-api-key' && <span className="badge badge-accent">Needs API key</span>}
            {tool.status !== 'needs-backend' && tool.status !== 'needs-api-key' && tool.category === 'ai' && <span className="badge badge-accent">On-device AI</span>}
            {tool.status !== 'needs-backend' && tool.status !== 'needs-api-key' && tool.multiple && tool.category !== 'ai' && <span className="badge">Batch</span>}
            <button
              type="button"
              className="fav-btn"
              aria-label={isFav ? `Remove ${tool.name} from favourites` : `Save ${tool.name} to favourites`}
              aria-pressed={isFav}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                toggleFavoriteTool(tool.id);
              }}
            >
              <Star size={16} fill={isFav ? 'currentColor' : 'none'} aria-hidden="true" />
            </button>
          </div>
        </div>
        <h3>{tool.name}</h3>
        <p>{tool.shortDesc}</p>
        <div className="tool-card-foot">
          <span>Open tool</span>
          <ArrowRight size={15} aria-hidden="true" />
        </div>
      </Link>
    </motion.div>
  );
}
