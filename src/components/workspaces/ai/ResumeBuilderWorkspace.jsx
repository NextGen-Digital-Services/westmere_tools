import { useState, useRef } from 'react';
import { Download, Printer, ArrowUp, ArrowDown, Sparkles, Upload, Save } from 'lucide-react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { generateText, getActiveAiConfig } from '../../../services/ai';
import { buildAiPrompt } from '../../../engines/ai/textPrompts';
import { downloadBlob } from '../../../utils/format';

const DEFAULT_RESUME = {
  fullName: 'Your Name',
  role: 'Product Designer & Developer',
  contact: 'you@example.com · Mumbai, India · linkedin.com/in/example',
  summary: 'Focused builder delivering accessible, reliable web products from concept through launch.',
  photoDataUrl: '',
  template: 'classic',
  sections: [
    { id: 'experience', title: 'Experience', body: 'Senior Developer — Studio Example (2023–Present)\nLed frontend architecture and cut page load time by 42%.' },
    { id: 'education', title: 'Education', body: 'B.Tech in Computer Science — Example University (2019–2023)' },
    { id: 'skills', title: 'Skills', body: 'JavaScript, React, Accessibility, CSS, PDF Generation, UI Design' },
  ],
};

export function ResumeBuilderWorkspace() {
  const [resume, setResume] = useState(DEFAULT_RESUME);
  const [suggestion, setSuggestion] = useState(null);
  const [aiError, setAiError] = useState('');
  const [busyAi, setBusyAi] = useState(false);
  const jsonRef = useRef(null);
  const photoRef = useRef(null);

  const moveSection = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= resume.sections.length) return;
    const next = [...resume.sections];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    setResume((r) => ({ ...r, sections: next }));
  };

  const improveSummaryWithAi = async () => {
    setAiError('');
    const cfg = getActiveAiConfig();
    if (!cfg.hasKey) {
      setAiError('No API key configured — Resume Builder still works fully without AI. Add a key in /settings/api-keys to use optional wording suggestions.');
      return;
    }
    setBusyAi(true);
    try {
      const p = buildAiPrompt('resume-improve', resume.summary, {});
      const res = await generateText(p);
      setSuggestion(res.text);
    } catch (err) {
      setAiError(err?.message || 'Could not generate suggestion.');
    } finally {
      setBusyAi(false);
    }
  };

  const exportPdf = async () => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const page = doc.addPage([595.28, 841.89]);
    let y = 790;
    const safe = (s) => String(s || '').replace(/[^\x20-\x7E\n]/g, ' ');
    const wrap = (text, f, size, maxWidth = 515) => {
      const out = [];
      for (const para of safe(text).split('\n')) {
        const words = para.split(' ');
        let line = '';
        for (const w of words) {
          const test = line ? `${line} ${w}` : w;
          if (f.widthOfTextAtSize(test, size) > maxWidth && line) {
            out.push(line);
            line = w;
          } else line = test;
        }
        out.push(line);
      }
      return out;
    };

    const accent = resume.template === 'modern' ? rgb(0.04, 0.12, 0.23) : rgb(0.1, 0.1, 0.1);
    page.drawText(safe(resume.fullName), { x: 40, y, size: 22, font: bold, color: accent });
    y -= 20;
    page.drawText(safe(resume.role), { x: 40, y, size: 12, font: bold, color: rgb(0.4, 0.4, 0.4) });
    y -= 16;
    page.drawText(safe(resume.contact), { x: 40, y, size: 9.5, font, color: rgb(0.3, 0.3, 0.3) });
    y -= 26;

    for (const line of wrap(resume.summary, font, 10.5)) {
      page.drawText(line, { x: 40, y, size: 10.5, font });
      y -= 15;
    }
    y -= 12;

    for (const sec of resume.sections) {
      if (y < 70) break;
      page.drawText(safe(sec.title).toUpperCase(), { x: 40, y, size: 11, font: bold, color: accent });
      y -= 16;
      for (const line of wrap(sec.body, font, 10)) {
        if (y < 50) break;
        page.drawText(line, { x: 40, y, size: 10, font });
        y -= 14;
      }
      y -= 12;
    }

    downloadBlob(new Blob([await doc.save()], { type: 'application/pdf' }), 'resume.pdf');
  };

  const accentColor = resume.template === 'modern' ? '#0B1F3A' : resume.template === 'gold' ? '#8B6914' : '#111827';

  return (
    <div className="workspace-grid">
      <div className="stage-card" style={{ padding: 24, background: '#FFFFFF', color: '#111827' }}>
        <div style={{ display: 'flex', gap: 16, alignItems: 'center', borderBottom: `2px solid ${accentColor}`, paddingBottom: 14, marginBottom: 16 }}>
          {resume.photoDataUrl && (
            <img src={resume.photoDataUrl} alt="Profile" style={{ width: 68, height: 68, borderRadius: 8, objectFit: 'cover' }} />
          )}
          <div>
            <h2 style={{ fontSize: 24, color: accentColor, margin: 0 }}>{resume.fullName}</h2>
            <div style={{ fontWeight: 600, fontSize: 13.5, color: '#374151' }}>{resume.role}</div>
            <div style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>{resume.contact}</div>
          </div>
        </div>
        <p style={{ fontSize: 13.5, lineHeight: 1.55, marginBottom: 16, color: '#1F2937' }}>{resume.summary}</p>
        {resume.sections.map((sec) => (
          <div key={sec.id} style={{ marginBottom: 14 }}>
            <h3 style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.06em', color: accentColor, borderBottom: '1px solid #E5E7EB', paddingBottom: 4, marginBottom: 6 }}>
              {sec.title}
            </h3>
            <div style={{ fontSize: 13, whiteSpace: 'pre-wrap', lineHeight: 1.5, color: '#1F2937' }}>{sec.body}</div>
          </div>
        ))}
      </div>

      <aside className="controls-panel" style={{ gap: 12 }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary btn-sm" onClick={exportPdf}><Download size={14} /> PDF</button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.print()}><Printer size={14} /> Print</button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => downloadBlob(new Blob([JSON.stringify(resume, null, 2)], { type: 'application/json' }), 'resume.json')}><Save size={14} /> JSON</button>
          <input ref={jsonRef} type="file" accept=".json" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { try { setResume(JSON.parse(await f.text())); } catch {} } e.target.value = ''; }} />
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => jsonRef.current?.click()}><Upload size={14} /> Load</button>
        </div>

        <select className="select-field" value={resume.template} onChange={(e) => setResume((r) => ({ ...r, template: e.target.value }))}>
          <option value="classic">Classic Template</option>
          <option value="modern">Navy Modern Template</option>
          <option value="gold">Executive Gold Template</option>
        </select>

        <input className="input-field" value={resume.fullName} onChange={(e) => setResume((r) => ({ ...r, fullName: e.target.value }))} placeholder="Full name" />
        <input className="input-field" value={resume.role} onChange={(e) => setResume((r) => ({ ...r, role: e.target.value }))} placeholder="Role / headline" />
        <input className="input-field" value={resume.contact} onChange={(e) => setResume((r) => ({ ...r, contact: e.target.value }))} placeholder="Contact info" />

        <div className="control-group">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <label className="control-label">Summary</label>
            <button type="button" className="btn btn-ghost btn-sm" disabled={busyAi} onClick={improveSummaryWithAi}>
              <Sparkles size={13} /> {busyAi ? 'Thinking…' : 'AI suggest'}
            </button>
          </div>
          <textarea className="textarea-field" value={resume.summary} onChange={(e) => setResume((r) => ({ ...r, summary: e.target.value }))} />
        </div>

        {aiError && <div className="alert alert-info" style={{ fontSize: 12 }}>{aiError}</div>}
        {suggestion && (
          <div className="alert alert-success" style={{ flexDirection: 'column', gap: 6, fontSize: 12.5 }}>
            <div><strong>AI Suggestion:</strong> {suggestion}</div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => { setResume((r) => ({ ...r, summary: suggestion })); setSuggestion(null); }}>Accept</button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSuggestion(null)}>Dismiss</button>
            </div>
          </div>
        )}

        <input ref={photoRef} type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) { const rd = new FileReader(); rd.onload = () => setResume((r) => ({ ...r, photoDataUrl: rd.result })); rd.readAsDataURL(f); } e.target.value = ''; }} />
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => photoRef.current?.click()}><Upload size={14} /> Optional photo</button>

        {resume.sections.map((sec, idx) => (
          <div key={sec.id} style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 12.5 }}>{sec.title}</strong>
              <div style={{ display: 'flex', gap: 2 }}>
                <button type="button" className="icon-btn" style={{ width: 28, height: 28 }} onClick={() => moveSection(idx, -1)} aria-label={`Move ${sec.title} up`}><ArrowUp size={13} /></button>
                <button type="button" className="icon-btn" style={{ width: 28, height: 28 }} onClick={() => moveSection(idx, 1)} aria-label={`Move ${sec.title} down`}><ArrowDown size={13} /></button>
              </div>
            </div>
            <textarea className="textarea-field" style={{ minHeight: 70, fontSize: 12 }} value={sec.body} onChange={(e) => setResume((r) => ({ ...r, sections: r.sections.map((s, i) => (i === idx ? { ...s, body: e.target.value } : s)) }))} />
          </div>
        ))}
      </aside>
    </div>
  );
}
