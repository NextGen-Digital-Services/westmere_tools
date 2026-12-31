import Decimal from 'decimal.js';
import { toDecimal, round2, amountInWords } from './money';

export const TAX_MODES = [
  { id: 'cgst_sgst', label: 'India GST (CGST + SGST)' },
  { id: 'igst', label: 'India GST (IGST)' },
  { id: 'uae_vat', label: 'UAE VAT (5% default)' },
  { id: 'none', label: 'No Tax' },
];

export function createDefaultDocument(docType = 'invoice') {
  const today = new Date().toISOString().slice(0, 10);
  const due = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
  const prefix = docType === 'quotation' ? 'QT' : docType === 'purchase-order' ? 'PO' : 'INV';

  return {
    docType,
    docNumber: `${prefix}-${new Date().getFullYear()}-001`,
    issueDate: today,
    dueDate: due,
    currency: 'INR',
    numberFormat: 'indian',
    taxMode: 'cgst_sgst',
    shipping: '0',
    applyRoundOff: true,
    logoDataUrl: '',
    business: {
      name: 'Westmere Studio',
      address: '42 Marine Drive, Mumbai 400020',
      taxId: '27AAACW1234F1Z5',
      email: 'billing@westmeretools.example',
      phone: '+91 22 4000 0000',
    },
    client: {
      name: 'Acme Trading Pvt. Ltd.',
      address: '18 MG Road, Bengaluru 560001',
      taxId: '29AABCA1234D1Z9',
      email: 'accounts@acme.example',
      phone: '',
    },
    items: [
      { id: '1', name: 'UI Architecture & Design System', hsn: '998314', qty: '1', rate: '45000', discountPct: '0', taxRate: '18' },
      { id: '2', name: 'Frontend Implementation Sprint', hsn: '998313', qty: '2', rate: '25000', discountPct: '5', taxRate: '18' },
    ],
    notes: 'Thank you for your business.',
    terms: 'Payment due within 14 days of issue date.',
    bankDetails: 'Bank: Example Bank · A/C: 001122334455 · IFSC: EXMP0000123 · UPI: westmere@okaxis',
    signatoryName: 'Authorized Signatory',
  };
}

/**
 * Exact Decimal.js totals calculation supporting mixed per-line tax rates,
 * line discounts, shipping, CGST+SGST / IGST / UAE VAT / none, and round-off.
 */
export function calculateDocumentTotals(doc) {
  const taxMode = doc?.taxMode || 'cgst_sgst';
  const currency = doc?.currency || 'INR';

  let subtotal = new Decimal(0);
  let totalDiscount = new Decimal(0);
  let totalTax = new Decimal(0);
  let cgst = new Decimal(0);
  let sgst = new Decimal(0);
  let igst = new Decimal(0);
  let vat = new Decimal(0);

  const lines = (doc?.items || []).map((item) => {
    const qty = Decimal.max(0, toDecimal(item.qty, new Decimal(0)));
    const rate = Decimal.max(0, toDecimal(item.rate, new Decimal(0)));
    const discPct = Decimal.min(100, Decimal.max(0, toDecimal(item.discountPct, new Decimal(0))));
    const taxRate =
      taxMode === 'none'
        ? new Decimal(0)
        : Decimal.min(100, Decimal.max(0, toDecimal(item.taxRate, new Decimal(taxMode === 'uae_vat' ? 5 : 0))));

    const gross = round2(qty.times(rate));
    const discount = round2(gross.times(discPct).div(100));
    const taxable = round2(gross.minus(discount));
    const taxAmount = round2(taxable.times(taxRate).div(100));
    const lineTotal = round2(taxable.plus(taxAmount));

    subtotal = subtotal.plus(gross);
    totalDiscount = totalDiscount.plus(discount);
    totalTax = totalTax.plus(taxAmount);

    if (taxMode === 'cgst_sgst') {
      const half = round2(taxAmount.div(2));
      cgst = cgst.plus(half);
      sgst = sgst.plus(taxAmount.minus(half));
    } else if (taxMode === 'igst') {
      igst = igst.plus(taxAmount);
    } else if (taxMode === 'uae_vat') {
      vat = vat.plus(taxAmount);
    }

    return {
      ...item,
      gross: gross.toNumber(),
      discount: discount.toNumber(),
      taxable: taxable.toNumber(),
      taxRateNum: taxRate.toNumber(),
      taxAmount: taxAmount.toNumber(),
      lineTotal: lineTotal.toNumber(),
    };
  });

  const shipping = round2(Decimal.max(0, toDecimal(doc?.shipping, new Decimal(0))));
  const taxableTotal = round2(subtotal.minus(totalDiscount));
  const preRound = round2(taxableTotal.plus(totalTax).plus(shipping));
  const grandTotal = doc?.applyRoundOff ? preRound.toDecimalPlaces(0, Decimal.ROUND_HALF_UP) : preRound;
  const roundOff = round2(grandTotal.minus(preRound));

  return {
    lines,
    subtotal: round2(subtotal).toNumber(),
    totalDiscount: round2(totalDiscount).toNumber(),
    taxableTotal: taxableTotal.toNumber(),
    totalTax: round2(totalTax).toNumber(),
    cgst: round2(cgst).toNumber(),
    sgst: round2(sgst).toNumber(),
    igst: round2(igst).toNumber(),
    vat: round2(vat).toNumber(),
    shipping: shipping.toNumber(),
    preRound: preRound.toNumber(),
    roundOff: roundOff.toNumber(),
    grandTotal: grandTotal.toNumber(),
    inWords: amountInWords(grandTotal, currency),
  };
}

export function convertQuotationToInvoice(quotationDoc) {
  const num = String(quotationDoc.docNumber || '').replace(/^QT-/i, 'INV-');
  return {
    ...quotationDoc,
    docType: 'invoice',
    docNumber: num.startsWith('INV-') ? num : `INV-${new Date().getFullYear()}-001`,
    issueDate: new Date().toISOString().slice(0, 10),
    dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    convertedFrom: quotationDoc.docNumber,
  };
}

/**
 * Multi-page A4 PDF export using real browser-shaped DOM rendered via html2canvas
 * (preserves ₹ symbol, Hindi Devanagari, and Urdu RTL shaping) packed into pdf-lib.
 * Splits cleanly across page boundaries using `[data-pdf-block]` / `[data-pdf-row]`
 * markers, repeating `[data-pdf-thead]` at the top of every continuation page so
 * no table row is ever sliced in half.
 */
export async function exportDocumentElementToPdf(rootElement, filename = 'document.pdf') {
  const [{ default: html2canvas }, { PDFDocument }] = await Promise.all([
    import('html2canvas'),
    import('pdf-lib'),
  ]);

  const A4_W_PT = 595.28;
  const A4_H_PT = 841.89;
  const MARGIN_PT = 24;
  const CONTENT_W_PT = A4_W_PT - MARGIN_PT * 2;
  const CONTENT_H_PT = A4_H_PT - MARGIN_PT * 2;

  const pdfDoc = await PDFDocument.create();

  // Helper to capture an element cleanly at 2x
  const capture = async (el) => {
    const canvas = await html2canvas(el, {
      scale: 2,
      backgroundColor: '#FFFFFF',
      useCORS: true,
      logging: false,
    });
    const dataUrl = canvas.toDataURL('image/png');
    const pngBytes = await fetch(dataUrl).then((r) => r.arrayBuffer());
    const img = await pdfDoc.embedPng(pngBytes);
    const drawH = (img.height / img.width) * CONTENT_W_PT;
    canvas.width = 0;
    canvas.height = 0;
    return { img, drawH };
  };

  // Capture logical blocks (header, table header, individual rows, footer totals)
  const headerEl = rootElement.querySelector('[data-pdf-header]');
  const theadEl = rootElement.querySelector('[data-pdf-thead]');
  const rowEls = [...rootElement.querySelectorAll('[data-pdf-row]')];
  const footerEl = rootElement.querySelector('[data-pdf-footer]');

  // If no structured blocks found, fall back to single-element capture
  if (!headerEl || !footerEl) {
    const { img, drawH } = await capture(rootElement);
    const page = pdfDoc.addPage([A4_W_PT, A4_H_PT]);
    const scale = Math.min(1, CONTENT_H_PT / drawH);
    page.drawImage(img, {
      x: MARGIN_PT,
      y: A4_H_PT - MARGIN_PT - drawH * scale,
      width: CONTENT_W_PT * scale,
      height: drawH * scale,
    });
    const bytes = await pdfDoc.save();
    return new Blob([bytes], { type: 'application/pdf' });
  }

  let page = pdfDoc.addPage([A4_W_PT, A4_H_PT]);
  let cursorY = A4_H_PT - MARGIN_PT;

  const place = (img, h) => {
    page.drawImage(img, { x: MARGIN_PT, y: cursorY - h, width: CONTENT_W_PT, height: h });
    cursorY -= h;
  };

  const headCap = await capture(headerEl);
  place(headCap.img, headCap.drawH);

  const theadCap = theadEl ? await capture(theadEl) : null;
  if (theadCap) {
    if (cursorY - theadCap.drawH < MARGIN_PT) {
      page = pdfDoc.addPage([A4_W_PT, A4_H_PT]);
      cursorY = A4_H_PT - MARGIN_PT;
    }
    place(theadCap.img, theadCap.drawH);
  }

  for (const row of rowEls) {
    const rowCap = await capture(row);
    if (cursorY - rowCap.drawH < MARGIN_PT) {
      page = pdfDoc.addPage([A4_W_PT, A4_H_PT]);
      cursorY = A4_H_PT - MARGIN_PT;
      if (theadCap) {
        place(theadCap.img, theadCap.drawH);
      }
    }
    place(rowCap.img, rowCap.drawH);
  }

  const footCap = await capture(footerEl);
  if (cursorY - footCap.drawH < MARGIN_PT) {
    page = pdfDoc.addPage([A4_W_PT, A4_H_PT]);
    cursorY = A4_H_PT - MARGIN_PT;
  }
  place(footCap.img, footCap.drawH);

  const bytes = await pdfDoc.save();
  return new Blob([bytes], { type: 'application/pdf' });
}
