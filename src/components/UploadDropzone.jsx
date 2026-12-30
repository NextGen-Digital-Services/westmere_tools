import { useRef, useState, useEffect, useCallback } from 'react';
import { Upload, ClipboardPaste, AlertCircle } from 'lucide-react';
import { SITE_CONFIG } from '../config/site';
import { formatBytes, getExtension } from '../utils/format';

function isFileAccepted(file, acceptStr) {
  if (!acceptStr) return true;
  const tokens = acceptStr.split(',').map((t) => t.trim().toLowerCase());
  const mime = (file.type || '').toLowerCase();
  const ext = `.${getExtension(file.name)}`;

  return tokens.some((token) => {
    if (token.startsWith('.')) return ext === token;
    if (token.endsWith('/*')) return mime.startsWith(token.slice(0, -1));
    return mime === token;
  });
}

export function UploadDropzone({
  accept,
  acceptLabel = 'JPG, PNG, WebP, AVIF, HEIC, SVG',
  multiple = false,
  onFiles,
  compact = false,
  title = 'Drop your image here',
  maxFiles = SITE_CONFIG.maxBatchFiles,
  enablePaste = true,
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');

  const handleFiles = useCallback(
    (fileList) => {
      setError('');
      const incoming = Array.from(fileList || []);
      if (!incoming.length) return;

      const accepted = [];
      const rejected = [];

      for (const file of incoming) {
        if (!isFileAccepted(file, accept)) {
          rejected.push(`"${file.name}" is not a supported format (${acceptLabel}).`);
          continue;
        }
        if (file.size === 0) {
          rejected.push(`"${file.name}" is empty (0 bytes).`);
          continue;
        }
        if (file.size > SITE_CONFIG.maxFileSizeBytes) {
          rejected.push(
            `"${file.name}" is ${formatBytes(file.size)}, exceeding the ${formatBytes(
              SITE_CONFIG.maxFileSizeBytes
            )} soft limit.`
          );
          continue;
        }
        accepted.push(file);
      }

      if (multiple && accepted.length > maxFiles) {
        rejected.push(`Only the first ${maxFiles} files were added to keep browser memory safe.`);
        accepted.length = maxFiles;
      }

      if (rejected.length > 0) {
        setError(rejected.slice(0, 2).join(' '));
      }

      if (accepted.length > 0) {
        onFiles?.(multiple ? accepted : [accepted[0]]);
      }
    },
    [accept, acceptLabel, maxFiles, multiple, onFiles]
  );

  useEffect(() => {
    if (!enablePaste) return;
    const onPaste = (e) => {
      // Ignore paste inside text inputs
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const items = e.clipboardData?.items;
      if (!items) return;
      const files = [];
      for (const item of items) {
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) files.push(f);
        }
      }
      if (files.length > 0) {
        e.preventDefault();
        handleFiles(files);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [enablePaste, handleFiles]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div
        role="button"
        tabIndex={0}
        className={`dropzone ${compact ? 'dropzone-compact' : ''} ${dragging ? 'dragging' : ''}`}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer?.files);
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          className="sr-only"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <div className="dropzone-icon">
          <Upload size={24} aria-hidden="true" />
        </div>
        <div className="dropzone-title">{dragging ? 'Release to open' : title}</div>
        <div className="dropzone-meta">
          Click to choose {multiple ? 'files' : 'a file'}, drag &amp; drop, or paste with Ctrl+V.
          <br />
          Accepted: {acceptLabel} · Max {formatBytes(SITE_CONFIG.maxFileSizeBytes)} per file.
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginTop: 4 }}>
          <span className="btn btn-primary btn-sm">
            Choose {multiple ? 'Images' : 'Image'}
          </span>
          <span className="badge" style={{ padding: '8px 10px', textTransform: 'none', fontWeight: 500 }}>
            <ClipboardPaste size={13} aria-hidden="true" /> Ctrl+V Paste
          </span>
        </div>
      </div>

      {error && (
        <div className="alert alert-danger" role="alert">
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
