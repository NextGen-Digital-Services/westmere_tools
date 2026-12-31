/**
 * Reusable File Tool Template wrapper (used by Image Studio and PDF Studio tools).
 */
export function FileToolTemplate({ toolbar, stage, sidebar, children }) {
  if (children) return children;
  return (
    <div className="workspace-grid">
      <div className="stage-card">
        {toolbar && <div className="stage-toolbar">{toolbar}</div>}
        {stage}
      </div>
      {sidebar && <aside className="controls-panel">{sidebar}</aside>}
    </div>
  );
}
