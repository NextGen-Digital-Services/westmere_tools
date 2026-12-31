/**
 * Reusable Document Builder Template (for Invoices, Quotations, Purchase Orders, Resumes, Cards).
 */
export function DocumentToolTemplate({ toolbar, editor, preview }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {toolbar && <div className="stage-card"><div className="stage-toolbar">{toolbar}</div></div>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20, alignItems: 'start' }}>
        <div className="stage-card" style={{ padding: 20 }}>{editor}</div>
        <div className="stage-card" style={{ padding: 20, overflowX: 'auto' }}>{preview}</div>
      </div>
    </div>
  );
}
