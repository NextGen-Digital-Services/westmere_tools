import { describe, it, expect } from 'vitest';
import {
  formatJson,
  validateJson,
  minifyJson,
  jsonToCsv,
  csvToJson,
} from '../../src/engines/developer/jsonTools';
import {
  base64Encode,
  base64Decode,
  urlEncode,
  urlDecode,
  htmlEntitiesEncode,
  htmlEntitiesDecode,
  decodeJwt,
} from '../../src/engines/developer/encodingTools';
import {
  generateUuids,
  generatePassword,
  hashText,
} from '../../src/engines/developer/securityTools';
import {
  formatHtml,
  minifyCss,
  minifyJs,
  formatXml,
  formatSql,
} from '../../src/engines/developer/codeTools';
import {
  convertTimestamp,
  convertColor,
  contrastRatio,
  buildQrPayload,
  generateQrCode,
  runRegexTest,
} from '../../src/engines/developer/utilityTools';

describe('Developer Studio — JSON & CSV tools', () => {
  it('formats, sorts keys, validates with line/col, and minifies JSON', () => {
    const raw = '{\n  "b": 1,\n  "a": 2\n}';
    const fmt = formatJson(raw, { indent: '2', sortKeys: true });
    expect(fmt.ok).toBe(true);
    expect(fmt.output.indexOf('"a"')).toBeLessThan(fmt.output.indexOf('"b"'));

    const min = minifyJson(raw);
    expect(min.ok).toBe(true);
    expect(min.output).toBe('{"b":1,"a":2}');
    expect(min.bytesSaved).toBeGreaterThan(0);

    const invalid = validateJson('{\n  "a": ,\n}');
    expect(invalid.valid).toBe(false);
    expect(invalid.line).toBeGreaterThanOrEqual(1);
    expect(invalid.column).toBeGreaterThanOrEqual(1);
    expect(validateJson('').valid).toBe(false);
  });

  it('converts nested JSON to CSV and escapes formula cells', () => {
    const data = JSON.stringify([
      { name: 'Asha', meta: { city: 'Mumbai' }, formula: '=SUM(A1)' },
    ]);
    const safe = jsonToCsv(data, { delimiter: ',', escapeFormulas: true });
    expect(safe.ok).toBe(true);
    expect(safe.output).toContain('meta.city');
    expect(safe.output).toContain("'=SUM(A1)");

    const raw = jsonToCsv(data, { delimiter: ';', escapeFormulas: false });
    expect(raw.output).toContain(';');
    expect(raw.output).toContain('=SUM(A1)');
  });

  it('converts CSV with quoted commas and newlines to JSON via PapaParse', async () => {
    const csv = 'name,note\n"Patel, Asha","Line 1\nLine 2"';
    const res = await csvToJson(csv, { header: true });
    expect(res.ok).toBe(true);
    const parsed = JSON.parse(res.output);
    expect(parsed[0].name).toBe('Patel, Asha');
    expect(parsed[0].note).toContain('\n');
    expect((await csvToJson('')).ok).toBe(false);
  });
});

describe('Developer Studio — Encoding & JWT', () => {
  it('matches exact Base64 test vector and supports Unicode + URL-safe', () => {
    expect(base64Encode('hello').output).toBe('aGVsbG8=');
    expect(base64Decode('aGVsbG8=').output).toBe('hello');

    const uni = 'नमस्ते سلام 🚀';
    const enc = base64Encode(uni, { urlSafe: true });
    expect(enc.ok).toBe(true);
    expect(enc.output).not.toMatch(/[+/=]/);
    expect(base64Decode(enc.output, { urlSafe: true }).output).toBe(uni);
    expect(base64Decode('%%%').ok).toBe(false);
  });

  it('matches exact URL encode test vector and handles malformed decode input', () => {
    expect(urlEncode('a b&c', { mode: 'component' }).output).toBe('a%20b%26c');
    expect(urlDecode('a%20b%26c', { mode: 'component' }).output).toBe('a b&c');
    expect(urlDecode('%E0%A4%A').ok).toBe(false);
  });

  it('encodes and decodes HTML entities including hex and decimal', () => {
    const enc = htmlEntitiesEncode('<div class="x">A & \'B\'</div>');
    expect(enc.output).toBe('&lt;div class=&quot;x&quot;&gt;A &amp; &#39;B&#39;&lt;/div&gt;');
    expect(htmlEntitiesDecode(enc.output).output).toBe('<div class="x">A & \'B\'</div>');
    expect(htmlEntitiesDecode('&#x20AC; &#169;').output).toBe('€ ©');
  });

  it('decodes JWT and explicitly flags signatureVerified: false', () => {
    const header = base64Encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }), { urlSafe: true }).output;
    const payload = base64Encode(JSON.stringify({ sub: '42', exp: 1893456000 }), { urlSafe: true }).output;
    const res = decodeJwt(`${header}.${payload}.sig`);
    expect(res.ok).toBe(true);
    expect(res.signatureVerified).toBe(false);
    expect(res.payload.sub).toBe('42');
    expect(decodeJwt('bad-token').ok).toBe(false);
  });
});

describe('Developer Studio — Security & Hashing (Exact Vectors)', () => {
  it('computes exact MD5, SHA-1, SHA-256 digests for "abc"', async () => {
    const res = await hashText('abc');
    expect(res.ok).toBe(true);
    expect(res.md5).toBe('900150983cd24fb0d6963f7d28e17f72');
    expect(res.sha1).toBe('a9993e364706816aba3e25717850c26c9cd0d89d');
    expect(res.sha256).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(res.sha512).toHaveLength(128);
  });

  it('generates UUID v4 and v7 in bulk', () => {
    const v4 = generateUuids({ version: 'v4', count: 5 });
    expect(v4.list).toHaveLength(5);
    expect(v4.list[0]).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);

    const v7 = generateUuids({ version: 'v7', count: 3 });
    expect(v7.list[0]).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it('generates crypto-secure passwords and rejects empty char sets', () => {
    const pw = generatePassword({ length: 24, upper: true, lower: true, digits: true, symbols: true });
    expect(pw.ok).toBe(true);
    expect(pw.output).toHaveLength(24);
    expect(pw.entropyBits).toBeGreaterThan(100);
    expect(generatePassword({ upper: false, lower: false, digits: false, symbols: false }).ok).toBe(false);
  });
});

describe('Developer Studio — Code Formatters & Utilities', () => {
  it('formats HTML, XML, SQL, and minifies CSS and JS', async () => {
    const html = await formatHtml('<div><p>hi</p></div>', { indentSize: 2 });
    expect(html.ok).toBe(true);
    expect(html.output).toContain('\n');

    const css = await minifyCss('.a { color: #ffffff; margin: 0px 0px 0px 0px; }');
    expect(css.ok).toBe(true);
    expect(css.bytesSaved).toBeGreaterThan(0);

    const js = await minifyJs('function add(alpha, beta) { return alpha + beta; }');
    expect(js.ok).toBe(true);
    expect(js.output.length).toBeLessThan(50);
    expect((await minifyJs('function ( {')).ok).toBe(false);

    expect(formatXml('<root><item>1</item></root>').ok).toBe(true);
    expect(formatXml('<root><item></root>').ok).toBe(false);

    const sql = await formatSql('select id, name from users where active = 1', { language: 'postgresql' });
    expect(sql.ok).toBe(true);
    expect(sql.output).toContain('SELECT');
  }, 15000);

  it('matches exact Timestamp 0 and Color #C9A24B vectors', () => {
    const ts = convertTimestamp('0');
    expect(ts.ok).toBe(true);
    expect(ts.utc).toBe('1970-01-01T00:00:00Z');
    expect(convertTimestamp('1970-01-01T00:00:00Z').seconds).toBe(0);
    expect(convertTimestamp('not-a-date').ok).toBe(false);

    const color = convertColor('#C9A24B', '#FFFFFF');
    expect(color.ok).toBe(true);
    expect(color.rgbStr).toBe('rgb(201, 162, 75)');
    expect(color.hslStr).toBe('hsl(41, 54%, 54%)');
    expect(contrastRatio('#0B1F3A', '#FFFFFF').aaNormal).toBe(true);
    expect(convertColor('invalid').ok).toBe(false);
  });

  it('builds QR payloads, generates PNG/SVG, and runs Regex match/replace', async () => {
    const wifi = buildQrPayload('wifi', { ssid: 'Westmere', password: 'secret', auth: 'WPA' });
    expect(wifi.payload).toBe('WIFI:T:WPA;S:Westmere;P:secret;H:false;;');

    const qr = await generateQrCode('https://westmeretools.example', { size: 256, fg: '#E0E0E0', bg: '#FFFFFF' });
    expect(qr.ok).toBe(true);
    expect(qr.svg).toContain('<svg');
    expect(qr.lowContrastWarning).toBe(true);

    const rx = runRegexTest('abc 123 def 456', '\\d+', 'g', '#');
    expect(rx.ok).toBe(true);
    expect(rx.count).toBe(2);
    expect(rx.replaced).toBe('abc # def #');
    expect(runRegexTest('x', '[unclosed', 'g').ok).toBe(false);
  });
});
