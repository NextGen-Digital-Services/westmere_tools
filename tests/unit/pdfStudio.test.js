import { describe, it, expect } from 'vitest';
import { PDFDocument, StandardFonts, degrees } from 'pdf-lib';
import {
  hasPdfSignature,
  parsePageRanges,
  computeSplitGroups,
  getEffectivePageBox,
  mapVisualPointToPdf,
  hasComplexScript,
} from '../../src/engines/pdf/pdfUtils';
import {
  mergePdfs,
  splitPdf,
  rotatePdf,
  deletePages,
  extractPages,
  reorderPages,
  addWatermark,
  addPageNumbers,
  readPdfMetadata,
  removePdfMetadata,
} from '../../src/engines/pdf/pdfOps';
import { qpdfEncrypt, qpdfDecrypt, qpdfIsEncrypted } from '../../src/engines/pdf/qpdfEngine';
import { checkDocxSignature } from '../../src/engines/pdf/officeAndOcr';
import { getToolCountForStudio } from '../../src/config/tools';

async function makeFixturePdf(pageCount = 1, { rotateFirst = 0, mixed = false, withMetadata = false } = {}) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);

  for (let i = 1; i <= pageCount; i++) {
    const w = mixed && i % 2 === 0 ? 400 : 595;
    const h = mixed && i % 2 === 0 ? 700 : 842;
    const page = doc.addPage([w, h]);
    if (i === 1 && rotateFirst) {
      page.setRotation(degrees(rotateFirst));
    }
    page.drawText(`Fixture Page ${i}`, { x: 40, y: h - 60, size: 18, font });
  }

  if (withMetadata) {
    doc.setTitle('Secret Title');
    doc.setAuthor('Jane Doe');
    doc.setSubject('Confidential Report');
    doc.setCreator('Test Suite');
    const xmp = doc.context.stream('<?xpacket begin=""?><x:xmpmeta/>');
    const xmpRef = doc.context.register(xmp);
    doc.catalog.set(doc.context.obj('Metadata'), xmpRef);
  }

  return new Uint8Array(await doc.save());
}

describe('PDF Studio — required vectors & geometry', () => {
  it('registers 18 PDF Studio tools (17 new + shared jpg-to-pdf)', () => {
    expect(getToolCountForStudio('pdf-tools')).toBe(18);
  });

  it('validates real PDF magic signatures and rejects corrupt/legacy .doc files', () => {
    expect(hasPdfSignature(new TextEncoder().encode('%PDF-1.7\n'))).toBe(true);
    expect(hasPdfSignature(new TextEncoder().encode('NOT_A_PDF'))).toBe(false);

    const oleDoc = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1]);
    expect(checkDocxSignature(oleDoc, 'legacy.doc').ok).toBe(false);
    expect(checkDocxSignature(new Uint8Array([0x50, 0x4b, 0x03, 0x04]), 'good.docx').ok).toBe(true);
  });

  it('parses range "1-3,5,8-" on 10 pages = [1,2,3,5,8,9,10] and rejects bad ranges', () => {
    expect(parsePageRanges('1-3,5,8-', 10)).toEqual({
      ok: true,
      pages: [1, 2, 3, 5, 8, 9, 10],
    });
    expect(parsePageRanges('5-2', 10).ok).toBe(false);
    expect(parsePageRanges('0', 10).ok).toBe(false);
    expect(parsePageRanges('15', 10).ok).toBe(false);
    expect(parsePageRanges('abc', 10).ok).toBe(false);
  });

  it('merges 3 + 7 pages = 10 pages', async () => {
    const p3 = await makeFixturePdf(3);
    const p7 = await makeFixturePdf(7);
    const merged = await mergePdfs([
      { name: 'a.pdf', bytes: p3 },
      { name: 'b.pdf', bytes: p7 },
    ]);
    expect(merged.pageCount).toBe(10);
  });

  it('splits 10 pages every 3 = [3, 3, 3, 1]', async () => {
    const p10 = await makeFixturePdf(10);
    const groups = computeSplitGroups(10, 'every-n', 3);
    expect(groups.groups.map((g) => g.length)).toEqual([3, 3, 3, 1]);

    const res = await splitPdf(p10, { mode: 'every-n', everyN: 3, baseName: 'doc' });
    expect(res.outputs.map((o) => o.pageCount)).toEqual([3, 3, 3, 1]);
    expect(res.outputs[0].name).toBe('doc_p1-3.pdf');
    expect(res.outputs[3].name).toBe('doc_p10.pdf');
  });

  it('deletes, extracts, rotates, and reorders pages cleanly', async () => {
    const mixed = await makeFixturePdf(4, { mixed: true });
    // Delete prevents deleting all pages
    await expect(deletePages(mixed, [1, 2, 3, 4])).rejects.toThrow();
    const trimmed = await deletePages(mixed, [2]);
    expect(trimmed.pageCount).toBe(3);

    const extracted = await extractPages(mixed, { pageNums: [1, 4], combine: true, baseName: 'm' });
    expect(extracted.pageCount).toBe(2);

    const reordered = await reorderPages(mixed, [2, 1, 4, 3]);
    const rDoc = await PDFDocument.load(reordered.bytes);
    // Page 2 had width 400 in fixture; now it must be first
    expect(Math.round(rDoc.getPage(0).getSize().width)).toBe(400);

    const rotated = await rotatePdf(mixed, { pageNums: [1], addDegrees: 90 });
    const rotDoc = await PDFDocument.load(rotated.bytes);
    expect(rotDoc.getPage(0).getRotation().angle).toBe(90);
  });

  it('removes Title, Author, and XMP metadata and verifies output is clean', async () => {
    const withMeta = await makeFixturePdf(2, { withMetadata: true });
    const before = await readPdfMetadata(withMeta);
    expect(before.title).toBe('Secret Title');
    expect(before.author).toBe('Jane Doe');
    expect(before.hasXmp).toBe(true);

    const cleaned = await removePdfMetadata(withMeta);
    expect(cleaned.verified.title).toBe('');
    expect(cleaned.verified.author).toBe('');
    expect(cleaned.verified.hasXmp).toBe(false);
  });

  it('handles watermark & page numbers on rotated mixed-size pages and detects Hindi/Urdu', async () => {
    const rotated = await makeFixturePdf(2, { rotateFirst: 90, mixed: true });
    const wm = await addWatermark(rotated, { text: 'DRAFT', position: 'tiled', pageNums: [1, 2] });
    expect(hasPdfSignature(wm.bytes)).toBe(true);
    expect(wm.usedCanvasForComplexScript).toBe(false);

    const pn = await addPageNumbers(rotated, { format: 'n_of_total', skipFirstPage: false });
    expect(pn.pageCount).toBe(2);

    expect(hasComplexScript('नमस्ते')).toBe(true);
    expect(hasComplexScript('سلام')).toBe(true);
    expect(hasComplexScript('Hello')).toBe(false);

    const doc = await PDFDocument.load(rotated);
    const box = getEffectivePageBox(doc.getPage(0));
    expect(box.rotation).toBe(90);
    expect(box.displayW).toBe(842);
    const mapped = mapVisualPointToPdf(box, 100, 50);
    expect(mapped.px).toBe(50);
    expect(mapped.py).toBe(100);
  });

  it('protects with AES-256 via qpdf, rejects wrong password, and unlocks with right password', async () => {
    const src = await makeFixturePdf(2);
    const encrypted = await qpdfEncrypt(src, { userPassword: 'secret-123' });
    expect(await qpdfIsEncrypted(encrypted)).toBe(true);
    await expect(qpdfDecrypt(encrypted, 'wrong-password')).rejects.toThrow();
    const unlocked = await qpdfDecrypt(encrypted, 'secret-123');
    expect(await qpdfIsEncrypted(unlocked)).toBe(false);
    const doc = await PDFDocument.load(unlocked);
    expect(doc.getPageCount()).toBe(2);
  });
});
