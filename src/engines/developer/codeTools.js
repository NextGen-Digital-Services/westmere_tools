/**
 * Pure code formatters & minifiers (Developer Studio):
 * HTML Formatter (js-beautify), CSS Minifier (csso), JS Minifier (terser),
 * XML Formatter, SQL Formatter (sql-formatter).
 */

export async function formatHtml(input, options = {}) {
  if (typeof input !== 'string' || !input.trim()) {
    return { ok: true, output: '' };
  }
  const mod = await import('js-beautify');
  const beautifyHtml = mod.html_beautify || mod.default?.html_beautify || mod.html;
  const indentSize = Number(options.indentSize) === 4 ? 4 : 2;
  const output = beautifyHtml(input, {
    indent_size: indentSize,
    indent_char: options.indent === 'tab' ? '\t' : ' ',
    wrap_line_length: 100,
    preserve_newlines: true,
    max_preserve_newlines: 2,
  });
  return { ok: true, output };
}

export async function minifyCss(input) {
  if (typeof input !== 'string' || !input.trim()) {
    return { ok: true, output: '', originalBytes: 0, minifiedBytes: 0, bytesSaved: 0 };
  }
  try {
    const csso = await import('csso');
    const minify = csso.minify || csso.default?.minify;
    const res = minify(input, { restructure: true });
    const output = res.css;
    const originalBytes = new TextEncoder().encode(input).length;
    const minifiedBytes = new TextEncoder().encode(output).length;
    return {
      ok: true,
      output,
      originalBytes,
      minifiedBytes,
      bytesSaved: originalBytes - minifiedBytes,
    };
  } catch (err) {
    return {
      ok: false,
      error: err?.message || 'CSS syntax error.',
      line: err?.line || 1,
      column: err?.column || 1,
    };
  }
}

export async function minifyJs(input) {
  if (typeof input !== 'string' || !input.trim()) {
    return { ok: true, output: '', originalBytes: 0, minifiedBytes: 0, bytesSaved: 0 };
  }
  try {
    const { minify } = await import('terser');
    const res = await minify(input, {
      compress: true,
      mangle: true,
    });
    const output = res.code || '';
    const originalBytes = new TextEncoder().encode(input).length;
    const minifiedBytes = new TextEncoder().encode(output).length;
    return {
      ok: true,
      output,
      originalBytes,
      minifiedBytes,
      bytesSaved: originalBytes - minifiedBytes,
    };
  } catch (err) {
    return {
      ok: false,
      error: err?.message || 'JavaScript syntax error.',
      line: err?.line || 1,
      column: err?.col != null ? err.col + 1 : 1,
    };
  }
}

export function formatXml(input, options = {}) {
  if (typeof input !== 'string' || !input.trim()) {
    return { ok: false, error: 'Input is empty. Paste XML to validate and format.', line: 1, column: 1 };
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(input, 'application/xml');
  const parseErr = doc.querySelector('parsererror');
  if (parseErr) {
    const msg = parseErr.textContent?.trim() || 'Invalid XML syntax.';
    const lineMatch = msg.match(/line\s+(\d+)/i);
    const colMatch = msg.match(/column\s+(\d+)/i);
    return {
      ok: false,
      error: msg.split('\n')[0],
      line: lineMatch ? Number(lineMatch[1]) : 1,
      column: colMatch ? Number(colMatch[1]) : 1,
    };
  }

  const indentUnit = options.indent === 'tab' ? '\t' : options.indent === '4' ? '    ' : '  ';
  const serialized = new XMLSerializer().serializeToString(doc);
  const tokens = serialized.replace(/(>)(<)(\/*)/g, '$1\n$2$3').split('\n');
  let pad = 0;
  const formatted = tokens
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return '';
      if (/^<\/.+>/.test(trimmed)) {
        pad = Math.max(0, pad - 1);
      }
      const out = indentUnit.repeat(pad) + trimmed;
      if (/^<[^!?/][^>]*[^/]>$/.test(trimmed) && !/<\/[^>]+>$/.test(trimmed)) {
        pad++;
      }
      return out;
    })
    .filter(Boolean)
    .join('\n');

  return { ok: true, output: formatted };
}

export async function formatSql(input, options = {}) {
  if (typeof input !== 'string' || !input.trim()) {
    return { ok: true, output: '' };
  }
  try {
    const { format } = await import('sql-formatter');
    const output = format(input, {
      language: options.language || 'sql',
      tabWidth: Number(options.indentSize) === 4 ? 4 : 2,
      keywordCase: options.keywordCase || 'upper',
    });
    return { ok: true, output };
  } catch (err) {
    return { ok: false, error: err?.message || 'Could not format SQL.' };
  }
}
