import { describe, it, expect } from 'vitest';
import {
  calculateGst,
  calculateProfitMargin,
  calculateDiscount,
  calculatePercentage,
  calculateLoanEmi,
  calculateSalary,
  calculateAge,
  calculateDateDifference,
  convertTimeZone,
  validateUpiId,
  buildUpiLink,
  computeEan13CheckDigit,
  validateBarcode,
  summarizeExpenses,
} from '../../src/engines/business/calculators';
import { amountInWords, formatMoney } from '../../src/engines/business/money';
import {
  calculateDocumentTotals,
  convertQuotationToInvoice,
  createDefaultDocument,
} from '../../src/engines/business/documentEngine';
import { convertCurrencyAmount } from '../../src/engines/business/currency';
import { getToolCountForStudio } from '../../src/config/tools';

describe('Business Studio — exact required test vectors', () => {
  it('GST 18% added to 1000 = tax 180 (CGST 90, SGST 90), total 1180; removed from 1180 = base 1000', () => {
    const add = calculateGst({ amount: 1000, rate: 18, mode: 'add', split: 'cgst_sgst' });
    expect(add.ok).toBe(true);
    expect(add.tax).toBe(180);
    expect(add.cgst).toBe(90);
    expect(add.sgst).toBe(90);
    expect(add.total).toBe(1180);

    const rem = calculateGst({ amount: 1180, rate: 18, mode: 'remove', split: 'cgst_sgst' });
    expect(rem.ok).toBe(true);
    expect(rem.base).toBe(1000);
    expect(rem.tax).toBe(180);
  });

  it('Cost 80, price 100 = profit 20, margin 20%, markup 25%', () => {
    const res = calculateProfitMargin({ cost: 80, price: 100 });
    expect(res.ok).toBe(true);
    expect(res.profit).toBe(20);
    expect(res.margin).toBe(20);
    expect(res.markup).toBe(25);

    const solved = calculateProfitMargin({ cost: 80, targetMargin: 20 });
    expect(solved.price).toBe(100);
  });

  it('2000 with 10% then 5% discount = 1710', () => {
    const res = calculateDiscount({ price: 2000, discounts: [10, 5] });
    expect(res.ok).toBe(true);
    expect(res.finalPrice).toBe(1710);
    expect(res.totalSavings).toBe(290);
    expect(res.effectivePercent).toBe(14.5);
  });

  it('EMI: principal 100000, 12% yearly, 12 months = 8884.88; 0% rate 12000/12 = 1000', () => {
    const loan = calculateLoanEmi({ principal: 100000, annualRate: 12, months: 12 });
    expect(loan.ok).toBe(true);
    expect(loan.emi).toBe(8884.88);
    expect(loan.schedule).toHaveLength(12);
    expect(loan.schedule[11].balance).toBe(0);

    const zero = calculateLoanEmi({ principal: 12000, annualRate: 0, months: 12 });
    expect(zero.ok).toBe(true);
    expect(zero.emi).toBe(1000);
    expect(zero.totalInterest).toBe(0);
    expect(zero.totalPayment).toBe(12000);
  });

  it('Age from 2000-01-01 on 2026-12-31 = 26 years, 11 months, 30 days', () => {
    const res = calculateAge('2000-01-01', '2026-12-31');
    expect(res.ok).toBe(true);
    expect(res.years).toBe(26);
    expect(res.months).toBe(11);
    expect(res.days).toBe(30);

    // Leap-day safety
    const leap = calculateAge('2000-02-29', '2026-02-28');
    expect(leap.ok).toBe(true);
    expect(leap.nextBirthday).toBe('2027-02-28');
  });

  it('2026-01-01 to 2026-12-31 = 364 days, 365 with end date included', () => {
    const ex = calculateDateDifference('2026-01-01', '2026-12-31', { includeEnd: false });
    expect(ex.totalDays).toBe(364);
    const inc = calculateDateDifference('2026-01-01', '2026-12-31', { includeEnd: true });
    expect(inc.totalDays).toBe(365);
    expect(inc.businessDays).toBe(261);
  });

  it('2026-01-15 12:00 India = 10:30 Dubai', () => {
    const res = convertTimeZone('2026-01-15T12:00', 'Asia/Kolkata', ['Asia/Dubai']);
    expect(res.ok).toBe(true);
    expect(res.targets[0].date).toBe('2026-01-15');
    expect(res.targets[0].time).toBe('10:30');
  });

  it('EAN-13 of 400638133393 has check digit 1', () => {
    expect(computeEan13CheckDigit('400638133393')).toBe(1);
    expect(validateBarcode('EAN13', '400638133393').value).toBe('4006381333931');
    expect(validateBarcode('EAN13', '4006381333939').ok).toBe(false);
  });
});

describe('Business Studio — Documents, Money, Currency, UPI, Salary, Expenses', () => {
  it('formats INR (Indian) and USD/AED (international) amounts and words accurately', () => {
    expect(formatMoney(100000, { currency: 'INR', format: 'indian' })).toBe('₹1,00,000.00');
    expect(formatMoney(100000, { currency: 'USD', format: 'international' })).toBe('$100,000.00');
    expect(amountInWords(100000, 'INR')).toBe('One Lakh Rupees Only');
    expect(amountInWords(125.5, 'AED')).toBe('One Hundred Twenty Five Dirhams and Fifty Fils Only');
    expect(amountInWords(1000, 'USD')).toBe('One Thousand Dollars Only');
  });

  it('computes document totals across many lines, mixed tax rates, shipping, and round off', () => {
    const doc = createDefaultDocument('invoice');
    doc.taxMode = 'cgst_sgst';
    doc.shipping = '100.35';
    doc.applyRoundOff = true;
    doc.items = Array.from({ length: 12 }, (_, i) => ({
      id: String(i + 1),
      name: `Service Item ${i + 1}`,
      hsn: '998314',
      qty: '2',
      rate: '125.10',
      discountPct: i % 2 === 0 ? '10' : '0',
      taxRate: i % 3 === 0 ? '5' : i % 3 === 1 ? '12' : '18',
    }));

    const totals = calculateDocumentTotals(doc);
    expect(totals.lines).toHaveLength(12);
    expect(totals.cgst + totals.sgst).toBeCloseTo(totals.totalTax, 2);
    expect(totals.grandTotal).toBe(Math.round(totals.preRound));
    expect(totals.inWords).toContain('Rupees Only');
  });

  it('converts Quotation to Invoice cleanly', () => {
    const qt = createDefaultDocument('quotation');
    qt.docNumber = 'QT-2026-042';
    const inv = convertQuotationToInvoice(qt);
    expect(inv.docType).toBe('invoice');
    expect(inv.docNumber).toBe('INV-2026-042');
    expect(inv.items).toHaveLength(qt.items.length);
  });

  it('validates percentage, salary, UPI, currency conversion, and expenses', () => {
    expect(calculatePercentage('of', 18, 1000).result).toBe(180);
    expect(calculatePercentage('whatPercent', 20, 0).ok).toBe(false);
    expect(calculateSalary({ earnings: [{ name: 'Basic', amount: 50000 }], deductions: [{ name: 'PF', amount: 3000 }] }).netAnnual).toBe(564000);
    expect(validateUpiId('merchant@okaxis')).toBe(true);
    expect(validateUpiId('bad-id')).toBe(false);
    expect(buildUpiLink({ upiId: 'merchant@okaxis', amount: 100 }).uri).toContain('upi://pay?');
    expect(convertCurrencyAmount(100, 'USD', 'INR', { rates: { USD: 1, INR: 84 } }).result).toBe(8400);
    expect(summarizeExpenses([{ category: 'Food', amount: 100 }, { category: 'Food', amount: 50 }, { category: 'Cab', amount: 50 }]).total).toBe(200);
    expect(getToolCountForStudio('business-tools')).toBe(17);
  });
});
