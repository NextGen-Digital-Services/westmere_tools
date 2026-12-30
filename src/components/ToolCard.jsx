import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { ToolIcon } from './Icon';

export function ToolCard({ tool, index = 0 }) {
  const catClass =
    tool.category === 'ai' ? 'cat-ai' : tool.category === 'convert' ? 'cat-convert' : '';

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.24, delay: Math.min(index * 0.025, 0.25) }}
      whileHover={{ y: -2 }}
      style={{ height: '100%' }}
    >
      <Link to={`/tools/${tool.slug}`} className="tool-card">
        <div className="tool-card-top">
          <div className={`tool-icon ${catClass}`}>
            <ToolIcon name={tool.icon} size={22} />
          </div>
          {tool.category === 'ai' && <span className="badge badge-accent">On-device AI</span>}
          {tool.multiple && tool.category !== 'ai' && <span className="badge">Batch</span>}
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
