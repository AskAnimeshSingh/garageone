import PDFDocument from 'pdfkit';
import type { ReportResult } from '../report.types';

function cellText(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value);
}

export async function buildPdfReport(report: ReportResult): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      margin: 40,
      size: 'A4',
      layout: report.columns.length > 6 ? 'landscape' : 'portrait',
    });
    const chunks: Buffer[] = [];

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageWidth =
      doc.page.width - doc.page.margins.left - doc.page.margins.right;

    doc.fontSize(16).font('Helvetica-Bold').text(report.title);
    doc.moveDown(0.3);
    doc
      .fontSize(9)
      .font('Helvetica')
      .fillColor('#555555')
      .text(`Generated: ${report.generatedAt}`);

    const filterEntries = Object.entries(report.filtersApplied);
    if (filterEntries.length > 0) {
      doc.text(
        `Filters: ${filterEntries.map(([k, v]) => `${k}=${v}`).join(' | ')}`,
      );
    }
    doc.fillColor('#000000');
    doc.moveDown(0.8);

    if (report.summary.length > 0) {
      doc.fontSize(11).font('Helvetica-Bold').text('Summary');
      doc.moveDown(0.3);
      doc.fontSize(9).font('Helvetica');
      for (const item of report.summary) {
        doc.text(`${item.label}: ${item.value}`);
      }
      doc.moveDown(0.8);
    }

    const colCount = Math.max(report.columns.length, 1);
    const colWidth = pageWidth / colCount;
    const startX = doc.page.margins.left;

    const drawHeader = () => {
      const y = doc.y;
      doc.rect(startX, y, pageWidth, 18).fill('#E8EEF5');
      doc.fillColor('#000000').font('Helvetica-Bold').fontSize(8);
      report.columns.forEach((col, i) => {
        const x = startX + i * colWidth + 3;
        doc.text(col.label, x, y + 5, {
          width: colWidth - 6,
          align: col.align === 'right' ? 'right' : 'left',
          lineBreak: false,
        });
      });
      doc.y = y + 22;
      doc.font('Helvetica');
    };

    drawHeader();

    for (const row of report.rows) {
      if (doc.y > doc.page.height - 60) {
        doc.addPage();
        drawHeader();
      }

      const y = doc.y;
      let rowHeight = 16;
      report.columns.forEach((col, i) => {
        const text = cellText(row[col.key]);
        const h = doc.heightOfString(text, { width: colWidth - 6 });
        rowHeight = Math.max(rowHeight, h + 6);
        doc.fontSize(8).text(text, startX + i * colWidth + 3, y + 3, {
          width: colWidth - 6,
          align: col.align === 'right' ? 'right' : 'left',
        });
      });
      doc.y = y + rowHeight;
      doc
        .moveTo(startX, doc.y)
        .lineTo(startX + pageWidth, doc.y)
        .strokeColor('#DDDDDD')
        .stroke();
      doc.strokeColor('#000000');
    }

    if (report.rows.length === 0) {
      doc.moveDown().fontSize(10).text('No rows matched the selected filters.');
    }

    doc.end();
  });
}
