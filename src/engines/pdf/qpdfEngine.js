/**
 * Lazy-loaded qpdf WASM wrapper (@neslinesli93/qpdf-wasm).
 * Handles AES-256 encryption, exact-password decryption, lossless optimisation, and repair.
 */

let qpdfFactoryPromise = null;

async function createQpdfInstance() {
  if (!qpdfFactoryPromise) {
    qpdfFactoryPromise = import('@neslinesli93/qpdf-wasm').then((m) => m.default || m);
  }
  const initQpdf = await qpdfFactoryPromise;
  const isNodeTest =
    typeof process !== 'undefined' &&
    Boolean(process.versions?.node) &&
    (typeof window === 'undefined' || import.meta.env?.MODE === 'test');

  let wasmBinary;
  let locateFile = () => '/qpdf/qpdf.wasm';

  if (isNodeTest) {
    const fs = await import(/* @vite-ignore */ 'node:fs');
    const path = await import(/* @vite-ignore */ 'node:path');
    wasmBinary = fs.readFileSync(path.resolve('public/qpdf/qpdf.wasm'));
    locateFile = () => path.resolve('public/qpdf/qpdf.wasm');
  }

  return initQpdf({
    locateFile,
    ...(wasmBinary ? { wasmBinary } : {}),
    print: () => {},
    printErr: () => {},
  });
}

async function runQpdfCommand(inputBytes, args) {
  const qpdf = await createQpdfInstance();
  const inPath = '/in.pdf';
  const outPath = '/out.pdf';
  const bytes = inputBytes instanceof Uint8Array ? inputBytes : new Uint8Array(inputBytes);

  qpdf.FS.writeFile(inPath, bytes);
  let exitCode = 0;
  try {
    exitCode = qpdf.callMain([...args]);
  } catch (err) {
    throw new Error(err?.message || 'qpdf failed while processing this PDF.');
  }

  // Exit code 0 = success, 3 = success with warnings in qpdf
  if (exitCode !== 0 && exitCode !== 3) {
    throw new Error(`qpdf exited with code ${exitCode}.`);
  }

  const outBytes = qpdf.FS.readFile(outPath);
  try {
    qpdf.FS.unlink(inPath);
    qpdf.FS.unlink(outPath);
  } catch {}
  return new Uint8Array(outBytes);
}

export async function qpdfEncrypt(inputBytes, { userPassword, ownerPassword, allowPrint = true, allowModify = false, allowExtract = false }) {
  if (!userPassword) {
    throw new Error('Password is required to protect the PDF.');
  }
  const owner = ownerPassword || userPassword;
  const args = [
    '--encrypt',
    userPassword,
    owner,
    '256',
    `--print=${allowPrint ? 'full' : 'none'}`,
    `--modify=${allowModify ? 'all' : 'none'}`,
    `--extract=${allowExtract ? 'y' : 'n'}`,
    '--',
    '/in.pdf',
    '/out.pdf',
  ];
  return runQpdfCommand(inputBytes, args);
}

export async function qpdfDecrypt(inputBytes, password) {
  if (password === undefined || password === null || password === '') {
    throw new Error('Enter the password required to unlock this PDF.');
  }
  try {
    return await runQpdfCommand(inputBytes, [`--password=${password}`, '--decrypt', '/in.pdf', '/out.pdf']);
  } catch {
    throw new Error('Wrong password or unable to decrypt this PDF.');
  }
}

export async function qpdfOptimize(inputBytes) {
  return runQpdfCommand(inputBytes, [
    '--object-streams=generate',
    '--recompress-flate',
    '--compression-level=9',
    '/in.pdf',
    '/out.pdf',
  ]);
}

export async function qpdfIsEncrypted(inputBytes) {
  try {
    const qpdf = await createQpdfInstance();
    const bytes = inputBytes instanceof Uint8Array ? inputBytes : new Uint8Array(inputBytes);
    qpdf.FS.writeFile('/chk.pdf', bytes);
    let stderrBuf = '';
    const origErr = console.error;
    // qpdf-wasm prints "/chk.pdf: invalid password" when encrypted and --requires-password fails without pw
    const code = qpdf.callMain(['--requires-password', '/chk.pdf']);
    try { qpdf.FS.unlink('/chk.pdf'); } catch {}
    if (code === 0) return true;
    // Fallback check via --show-encryption using pdf-lib detection
    const { PDFDocument } = await import('pdf-lib');
    try {
      await PDFDocument.load(bytes, { ignoreEncryption: false });
      return false;
    } catch (err) {
      return /encrypt|password/i.test(err?.message || stderrBuf);
    }
  } catch (err) {
    return /encrypt|password/i.test(err?.message || '');
  }
}
