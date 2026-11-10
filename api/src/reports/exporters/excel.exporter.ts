import ExcelJS from 'exceljs';
import type { ReportResult } from '../report.types';

export async function buildExcelReport(report: ReportResult): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'GarageOne';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet(report.title.slice(0, 31) || 'Report');

  sheet.addRow([report.title]);
  sheet.getRow(1).font = { bold: true, size: 14 };
  sheet.addRow([`Generated: ${report.generatedAt}`]);

  const filterEntries = Object.entries(report.filtersApplied);
  if (filterEntries.length > 0) {
    sheet.addRow([
      `Filters: ${filterEntries.map(([k, v]) => `${k}=${v}`).join(' | ')}`,
    ]);
  }

  sheet.addRow([]);

  if (report.summary.length > 0) {
    sheet.addRow(['Summary']);
    sheet.getRow(sheet.rowCount).font = { bold: true };
    for (const item of report.summary) {
      sheet.addRow([item.label, item.value]);
    }
    sheet.addRow([]);
  }

  const headerRow = sheet.addRow(report.columns.map((c) => c.label));
  headerRow.font = { bold: true };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFE8EEF5' },
  };

  for (const row of report.rows) {
    sheet.addRow(
      report.columns.map((col) => {
        const value = row[col.key];
        if (value === null || value === undefined) return '';
        return value as ExcelJS.CellValue;
      }),
    );
  }

  report.columns.forEach((col, index) => {
    const column = sheet.getColumn(index + 1);
    column.width = Math.min(
      40,
      Math.max(12, col.label.length + 4),
    );
    if (col.align === 'right') {
      column.alignment = { horizontal: 'right' };
    }
  });

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
