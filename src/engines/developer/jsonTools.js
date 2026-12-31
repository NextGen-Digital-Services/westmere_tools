/**
 * Pure JSON & CSV tools engine (Developer Studio).
 */

function offsetToLineCol(text, offset) {
  const safe = Math.max(0, Math.min(text.length, offset));
  let line = 1;
  let col = 1;
  for (let i = 0; i < safe; i++) {
    if (text.charCodeAt(i) === 10) {
      line++;
      col = 1;
    } else {
      col++;
    }
  }
  return { line, column: col };
}

function extractJsonErrorLocation(text, message) {
  const lcMatch = message.match(/line\s+(\d+)\s+column\s+(\d+)/i);
  if (lcMatch) {
    return { line: Number(lcMatch[1]), column: Number(lcMatch[2]) };
  }
  const posMatch = message.match(/position\s+(\d+)/i);
  if (posMatch) {
    return offsetToLineCol(text, Number(posMatch[1]));
  }
  // Fallback: last character location for unexpected end of input
  if (/unexpected end/i.test(message)) {
    return offsetToLineCol(text, text.length);
  }
  return { line: 1, column: 1 };
}

function sortKeysDeep(value) {
  if (Array.isArray(value)) return value.map(sortKeysDeep);
  if (value && typeof value === 'object') {
    const out = {};
    for (const key of Object.keys(value).sort((a, b) => a.localeCompare(b))) {
      out[key] = sortKeysDeep(value[key]);
    }
    return out;
  }
  return value;
}

export function validateJson(input) {
  if (typeof input !== 'string' || !input.trim()) {
    return { valid: false, error: 'Input is empty. Paste JSON to validate.', line: 1, column: 1 };
  }
  try {
    const value = JSON.parse(input);
    const type = Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value;
    const byteSize = new TextEncoder().encode(input).length;
    return {
      valid: true,
      value,
      type,
      byteSize,
      keys: value && typeof value === 'object' ? Object.keys(value).length : 0,
    };
  } catch (err) {
    const loc = extractJsonErrorLocation(input, err.message || '');
    return {
      valid: false,
      error: err.message || 'Invalid JSON syntax.',
      line: loc.line,
      column: loc.column,
    };
  }
}

export function formatJson(input, options = {}) {
  const check = validateJson(input);
  if (!check.valid) return { ok: false, error: check.error, line: check.line, column: check.column };

  const indentOpt = options.indent ?? '2';
  const space = indentOpt === 'tab' ? '\t' : indentOpt === '4' ? 4 : 2;
  const data = options.sortKeys ? sortKeysDeep(check.value) : check.value;
  const output = JSON.stringify(data, null, space);
  return { ok: true, output, value: data, bytes: new TextEncoder().encode(output).length };
}

export function minifyJson(input) {
  const check = validateJson(input);
  if (!check.valid) return { ok: false, error: check.error, line: check.line, column: check.column };

  const output = JSON.stringify(check.value);
  const originalBytes = new TextEncoder().encode(input).length;
  const minifiedBytes = new TextEncoder().encode(output).length;
  return {
    ok: true,
    output,
    originalBytes,
    minifiedBytes,
    bytesSaved: originalBytes - minifiedBytes,
  };
}

function flattenObject(obj, prefix = '', target = {}) {
  if (obj === null || obj === undefined) {
    target[prefix || 'value'] = '';
    return target;
  }
  if (typeof obj !== 'object' || Array.isArray(obj)) {
    target[prefix || 'value'] = Array.isArray(obj) ? JSON.stringify(obj) : obj;
    return target;
  }
  const keys = Object.keys(obj);
  if (keys.length === 0 && prefix) {
    target[prefix] = '';
    return target;
  }
  for (const key of keys) {
    const path = prefix ? `${prefix}.${key}` : key;
    const val = obj[key];
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      flattenObject(val, path, target);
    } else if (Array.isArray(val)) {
      target[path] = JSON.stringify(val);
    } else {
      target[path] = val === null || val === undefined ? '' : val;
    }
  }
  return target;
}

function escapeCsvCell(raw, delimiter, escapeFormulas) {
  let str = raw === null || raw === undefined ? '' : String(raw);
  if (escapeFormulas && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  const needsQuote =
    str.includes(delimiter) || str.includes('"') || str.includes('\n') || str.includes('\r');
  if (needsQuote) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function jsonToCsv(input, options = {}) {
  const check = validateJson(input);
  if (!check.valid) return { ok: false, error: check.error, line: check.line, column: check.column };

  const delimiter = options.delimiter === 'tab' ? '\t' : options.delimiter || ',';
  const escapeFormulas = options.escapeFormulas !== false;

  const rowsRaw = Array.isArray(check.value)
    ? check.value
    : check.value && typeof check.value === 'object'
    ? [check.value]
    : [{ value: check.value }];

  if (rowsRaw.length === 0) {
    return { ok: true, output: '', rows: 0, columns: 0 };
  }

  const flattened = rowsRaw.map((item) =>
    item && typeof item === 'object' && !Array.isArray(item)
      ? flattenObject(item)
      : { value: item === null || item === undefined ? '' : item }
  );

  const headerSet = new Set();
  for (const row of flattened) {
    for (const k of Object.keys(row)) headerSet.add(k);
  }
  const headers = [...headerSet];

  const lines = [headers.map((h) => escapeCsvCell(h, delimiter, false)).join(delimiter)];
  for (const row of flattened) {
    lines.push(headers.map((h) => escapeCsvCell(row[h], delimiter, escapeFormulas)).join(delimiter));
  }

  return {
    ok: true,
    output: lines.join('\n'),
    rows: flattened.length,
    columns: headers.length,
  };
}

export async function csvToJson(input, options = {}) {
  if (typeof input !== 'string' || !input.trim()) {
    return { ok: false, error: 'Input is empty. Paste CSV text to convert.' };
  }
  const mod = await import('papaparse');
  const Papa = mod.default || mod;
  const header = options.header !== false;
  const delimiter = options.delimiter === 'tab' ? '\t' : options.delimiter || '';

  const parsed = Papa.parse(input, {
    header,
    delimiter,
    skipEmptyLines: 'greedy',
    dynamicTyping: Boolean(options.dynamicTyping),
  });

  if (parsed.errors?.length && (!parsed.data || parsed.data.length === 0)) {
    const first = parsed.errors[0];
    return {
      ok: false,
      error: first.message || 'Could not parse CSV.',
      line: typeof first.row === 'number' ? first.row + 1 : 1,
      column: 1,
    };
  }

  const output = JSON.stringify(parsed.data, null, 2);
  return {
    ok: true,
    output,
    rows: parsed.data.length,
    warnings: parsed.errors?.length || 0,
  };
}
