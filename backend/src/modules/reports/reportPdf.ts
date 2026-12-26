import PDFDocument from 'pdfkit';
import { monthName, toDb } from '../../lib/dates.js';
import { formatMoney } from '../../lib/money.js';
import type { ReportData } from './reports.service.js';

const NAVY = '#0b1f3a';
const EMERALD = '#047857';
const INK = '#1f2937';
const MUTED = '#6b7280';
const LINE = '#d9dee5';
const MARGIN = 48;

type Doc = PDFKit.PDFDocument;
interface Column {
  title: string;
  width: number;
  right?: boolean;
}

/** The built-in PDF fonts cover Latin text only. Anything else prints as "?" rather than as wrong letters. */
const latin = (value: string) => value.normalize('NFC').replace(/[^\u0020-\u007E\u00A0-\u00FF\u2013\u2014\u2018-\u201D\u2022\u2026\u20AC]/g, '?');
const longDate = (iso: string) => new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' }).format(toDb(iso));
const percent = (v: number | null) => (v === null ? '-' : `${v.toFixed(1)}%`);
const signed = (v: number | null) => (v === null ? '-' : `${v > 0 ? '+' : ''}${v.toFixed(1)}%`);

const contentWidth = (doc: Doc) => doc.page.width - MARGIN * 2;
function ensureRoom(doc: Doc, height: number) {
  if (doc.y + height > doc.page.height - MARGIN - 20) doc.addPage();
}

function heading(doc: Doc, title: string) {
  ensureRoom(doc, 90);
  doc.moveDown(1.4).font('Helvetica-Bold').fontSize(13).fillColor(NAVY).text(title, MARGIN).moveDown(0.5);
}

function row(doc: Doc, columns: Column[], cells: string[], style: { font: string; color: string }) {
  const y = doc.y;
  let x = MARGIN;
  doc.font(style.font).fontSize(9).fillColor(style.color);
  columns.forEach((c, i) => {
    doc.text(latin(cells[i] ?? ''), x, y + 5, { width: c.width - 8, align: c.right ? 'right' : 'left', lineBreak: false, ellipsis: true, height: 11 });
    x += c.width;
  });
  doc.y = y + 20;
  doc.moveTo(MARGIN, doc.y).lineTo(MARGIN + contentWidth(doc), doc.y).lineWidth(0.5).strokeColor(LINE).stroke();
}

function table(doc: Doc, columns: Column[], rows: string[][]) {
  const head = () => row(doc, columns, columns.map((c) => c.title), { font: 'Helvetica-Bold', color: MUTED });
  head();
  for (const cells of rows) {
    if (doc.y + 20 > doc.page.height - MARGIN - 20) {
      doc.addPage();
      head();
    }
    row(doc, columns, cells, { font: 'Helvetica', color: INK });
  }
  doc.x = MARGIN;
}

function header(doc: Doc, r: ReportData, name: string) {
  doc.rect(0, 0, doc.page.width, 104).fill(NAVY);
  doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(20).text('Financial report', MARGIN, 32);
  doc.font('Helvetica').fontSize(10).fillColor('#c7d2e1').text(latin(`${name}  |  ${longDate(r.from)} to ${longDate(r.to)}`), MARGIN, 60);
  doc.font('Helvetica-Bold').fontSize(12).fillColor('#6ee7b7').text('Mizan', MARGIN, 36, { width: contentWidth(doc), align: 'right' });
  doc.y = 126;
}

function summary(doc: Doc, r: ReportData, amount: (v: string) => string) {
  const figures = [
    ['Income', amount(r.totals.income), signed(r.changes.income)],
    ['Expenses', amount(r.totals.expenses), signed(r.changes.expenses)],
    ['Net cash flow', amount(r.totals.net), signed(r.changes.net)],
    ['Savings rate', percent(r.totals.savingsRate), `was ${percent(r.previous.totals.savingsRate)}`],
  ] as const;
  const width = contentWidth(doc) / figures.length;
  const top = doc.y;
  figures.forEach(([label, value, note], i) => {
    const x = MARGIN + i * width;
    doc.font('Helvetica').fontSize(9).fillColor(MUTED).text(label, x, top, { width: width - 10 });
    doc.font('Helvetica-Bold').fontSize(12.5).fillColor(INK).text(value, x, top + 15, { width: width - 10, height: 15, ellipsis: true });
    doc.font('Helvetica').fontSize(9).fillColor(MUTED).text(note, x, top + 33, { width: width - 10 });
  });
  doc.x = MARGIN;
  doc.y = top + 56;
  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor(MUTED)
    .text(
      `Changes compare with ${longDate(r.previous.from)} to ${longDate(r.previous.to)}. Average daily spending was ${amount(r.totals.averageDailySpending)}. ` +
        `${amount(r.totals.movedToSavings)} moved to savings goals, which is not counted as spending.`,
      { width: contentWidth(doc) },
    );
}

function categoryBars(doc: Doc, r: ReportData, amount: (v: string) => string) {
  const top = Math.max(...r.expenseCategories.map((c) => c.share));
  const barWidth = 190;
  for (const c of r.expenseCategories) {
    ensureRoom(doc, 22);
    const y = doc.y;
    doc.font('Helvetica').fontSize(9).fillColor(INK).text(latin(c.name), MARGIN, y + 4, { width: 140, height: 11, ellipsis: true });
    doc.rect(MARGIN + 150, y + 4, Math.max(2, (c.share / top) * barWidth), 9).fill(EMERALD);
    doc.fillColor(INK).text(amount(c.amount), MARGIN + 350, y + 4, { width: 100, align: 'right', lineBreak: false });
    doc.fillColor(MUTED).text(percent(c.share), MARGIN + 455, y + 4, { width: 44, align: 'right', lineBreak: false });
    doc.x = MARGIN;
    doc.y = y + 20;
  }
}

export function reportToPdf(r: ReportData, name: string): Promise<Buffer> {
  const doc = new PDFDocument({ size: 'A4', margin: MARGIN, bufferPages: true, info: { Title: 'Financial report', Author: 'Mizan' } });
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
  const amount = (v: string) => formatMoney(v, r.currency);

  header(doc, r, name);
  summary(doc, r, amount);

  heading(doc, 'Spending by category');
  if (r.expenseCategories.length) categoryBars(doc, r, amount);
  else doc.font('Helvetica').fontSize(10).fillColor(MUTED).text('No expenses were recorded in this period.');

  heading(doc, 'Month by month');
  table(
    doc,
    [{ title: 'Month', width: 119 }, ...['Income', 'Expenses', 'Net'].map((title) => ({ title, width: 100, right: true })), { title: 'Savings rate', width: 80, right: true }],
    r.months.map((m) => [monthName(m.month), amount(m.income), amount(m.expenses), amount(m.net), percent(m.savingsRate)]),
  );

  if (r.budgets.length) {
    heading(doc, 'Budget performance');
    table(
      doc,
      [
        { title: 'Month', width: 90 },
        { title: 'Budget', width: 119 },
        ...['Limit', 'Spent'].map((title) => ({ title, width: 100, right: true })),
        { title: 'Used', width: 90, right: true },
      ],
      r.budgets.flatMap((b) => [
        [monthName(b.month), 'Total', amount(b.limit), amount(b.spent), percent(b.percentUsed)],
        ...b.items.map((i) => ['', i.category.name, amount(i.limit), amount(i.spent), percent(i.percentUsed)]),
      ]),
    );
  }

  if (r.largestExpenses.length) {
    heading(doc, 'Largest expenses');
    table(
      doc,
      [{ title: 'Date', width: 110 }, { title: 'Title', width: 169 }, { title: 'Category', width: 120 }, { title: 'Amount', width: 100, right: true }],
      r.largestExpenses.map((t) => [longDate(t.date), t.title, t.category, amount(t.amount)]),
    );
  }

  const pages = doc.bufferedPageRange().count;
  for (let i = 0; i < pages; i++) {
    doc.switchToPage(i);
    // Text below the bottom margin would otherwise start another page.
    doc.page.margins.bottom = 0;
    doc.font('Helvetica').fontSize(8).fillColor(MUTED).text(`Page ${i + 1} of ${pages}`, MARGIN, doc.page.height - 34, { width: contentWidth(doc), align: 'right' });
  }
  doc.end();
  return done;
}
