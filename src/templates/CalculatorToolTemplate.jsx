/**
 * Reusable Calculator Template (for Business Studio calculators).
 */
export function CalculatorToolTemplate({ inputs, summary, breakdown, error }) {
  return (
    <div className="workspace-grid">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {error && (
          <div className="alert alert-danger" role="alert">
            <span>{error}</span>
          </div>
        )}
        {summary && (
          <div className="stage-card">
            <div className="stats-strip" style={{ borderTop: 0 }}>
              {summary}
            </div>
          </div>
        )}
        {breakdown && <div className="stage-card" style={{ padding: 20 }}>{breakdown}</div>}
      </div>
      <aside className="controls-panel">{inputs}</aside>
    </div>
  );
}
