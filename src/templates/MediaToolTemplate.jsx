/**
 * Reusable Media Tool Template (for Creator Studio ffmpeg.wasm & Whisper workflows).
 */
export function MediaToolTemplate({ uploader, preview, controls, progress }) {
  return (
    <div className="workspace-grid">
      <div className="stage-card">
        <div style={{ padding: 20 }}>
          {progress && <div style={{ marginBottom: 16 }}>{progress}</div>}
          {preview || uploader}
        </div>
      </div>
      {controls && <aside className="controls-panel">{controls}</aside>}
    </div>
  );
}
