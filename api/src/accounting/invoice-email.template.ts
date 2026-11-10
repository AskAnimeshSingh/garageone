export type InvoiceEmailLine = {
  kind: 'labor' | 'part';
  description: string;
  qty: number;
  unitPrice: number;
  amount: number;
};

export type InvoiceEmailPayload = {
  appName: string;
  primaryColor: string;
  currency: string;
  supportEmail: string;
  supportPhone: string;
  companyAddress: string;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate?: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  vehicleLabel?: string;
  plateNumber?: string;
  roNumber?: string;
  laborTotal: number;
  partsTotal: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  lines: InvoiceEmailLine[];
  notes?: string;
};

function money(currency: string, n: number) {
  return `${currency} ${n.toFixed(2)}`;
}

function esc(s: string) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildInvoiceEmail(p: InvoiceEmailPayload) {
  const balance = Math.max(0, p.totalAmount - p.paidAmount);
  const accent = p.primaryColor || '#f59e0b';
  const lineRows = p.lines.length
    ? p.lines
        .map(
          (l) => `
      <tr>
        <td style="padding:10px 12px;border-bottom:1px solid #e8eef2;font-size:13px;color:#1f2a33;">
          <div style="font-weight:600;">${esc(l.description)}</div>
          <div style="color:#6b7c88;font-size:11px;margin-top:2px;text-transform:uppercase;letter-spacing:0.04em;">${l.kind}</div>
        </td>
        <td style="padding:10px 12px;border-bottom:1px solid #e8eef2;text-align:center;font-size:13px;color:#4b5c68;">${l.qty}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e8eef2;text-align:right;font-size:13px;color:#4b5c68;">${money(p.currency, l.unitPrice)}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e8eef2;text-align:right;font-size:13px;font-weight:600;color:#1f2a33;">${money(p.currency, l.amount)}</td>
      </tr>`,
        )
        .join('')
    : `
      <tr>
        <td colspan="4" style="padding:14px 12px;color:#6b7c88;font-size:13px;">Service charges as summarized below.</td>
      </tr>`;

  const subject = `${p.appName} invoice ${p.invoiceNumber} — ${money(p.currency, p.totalAmount)}`;

  const text = [
    `${p.appName} — Invoice ${p.invoiceNumber}`,
    `Dear ${p.customerName},`,
    ``,
    `Thank you for choosing ${p.appName}. Your service invoice is ready.`,
    p.roNumber ? `Repair order: ${p.roNumber}` : '',
    p.vehicleLabel ? `Vehicle: ${p.vehicleLabel}` : '',
    p.plateNumber ? `Plate: ${p.plateNumber}` : '',
    ``,
    `Labor: ${money(p.currency, p.laborTotal)}`,
    `Parts: ${money(p.currency, p.partsTotal)}`,
    p.discountAmount > 0
      ? `Discount: -${money(p.currency, p.discountAmount)}`
      : '',
    `Tax (${p.taxRate}%): ${money(p.currency, p.taxAmount)}`,
    `Total: ${money(p.currency, p.totalAmount)}`,
    `Paid: ${money(p.currency, p.paidAmount)}`,
    `Balance due: ${money(p.currency, balance)}`,
    ``,
    p.notes ? `Notes: ${p.notes}` : '',
    ``,
    p.supportEmail || p.supportPhone
      ? `Questions? ${[p.supportEmail, p.supportPhone].filter(Boolean).join(' · ')}`
      : '',
    `— ${p.appName}`,
  ]
    .filter(Boolean)
    .join('\n');

  const html = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:0;background:#f3f6f8;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#16242f;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f3f6f8;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" style="max-width:640px;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #dbe4ea;">
        <tr>
          <td style="background:linear-gradient(135deg,#16242f 0%,#283947 60%,#1a2a36 100%);padding:28px 28px 22px;">
            <div style="font-size:11px;letter-spacing:0.18em;text-transform:uppercase;color:#c9d5de;">${esc(p.appName)}</div>
            <div style="margin-top:8px;font-size:26px;font-weight:700;color:#ffffff;">Service invoice</div>
            <div style="margin-top:6px;font-size:14px;color:#d7e0e7;">Your vehicle is ready — here’s a clear breakdown of the work completed.</div>
          </td>
        </tr>
        <tr>
          <td style="padding:0 28px;">
            <table role="presentation" width="100%" style="margin-top:-14px;background:#fff;border:1px solid #e5edf2;border-radius:12px;">
              <tr>
                <td style="padding:14px 16px;width:50%;vertical-align:top;">
                  <div style="font-size:11px;color:#6b7c88;text-transform:uppercase;letter-spacing:0.08em;">Invoice</div>
                  <div style="font-size:18px;font-weight:700;color:#16242f;margin-top:4px;">${esc(p.invoiceNumber)}</div>
                  <div style="font-size:12px;color:#6b7c88;margin-top:4px;">Issued ${esc(p.invoiceDate)}${p.dueDate ? ` · Due ${esc(p.dueDate)}` : ''}</div>
                </td>
                <td style="padding:14px 16px;width:50%;vertical-align:top;text-align:right;">
                  <div style="display:inline-block;background:${accent};color:#16242f;font-weight:700;font-size:12px;padding:6px 10px;border-radius:999px;">Balance ${money(p.currency, balance)}</div>
                  <div style="font-size:20px;font-weight:700;margin-top:8px;color:#16242f;">${money(p.currency, p.totalAmount)}</div>
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td style="padding:22px 28px 8px;">
            <table role="presentation" width="100%">
              <tr>
                <td style="vertical-align:top;width:50%;padding-right:10px;">
                  <div style="font-size:11px;color:#6b7c88;text-transform:uppercase;letter-spacing:0.08em;">Bill to</div>
                  <div style="font-size:15px;font-weight:600;margin-top:4px;">${esc(p.customerName)}</div>
                  <div style="font-size:12px;color:#6b7c88;margin-top:2px;">${esc(p.customerEmail)}</div>
                  ${p.customerPhone ? `<div style="font-size:12px;color:#6b7c88;">${esc(p.customerPhone)}</div>` : ''}
                </td>
                <td style="vertical-align:top;width:50%;">
                  <div style="font-size:11px;color:#6b7c88;text-transform:uppercase;letter-spacing:0.08em;">Service details</div>
                  ${p.roNumber ? `<div style="font-size:13px;margin-top:4px;"><strong>RO</strong> ${esc(p.roNumber)}</div>` : ''}
                  ${p.vehicleLabel ? `<div style="font-size:13px;margin-top:2px;">${esc(p.vehicleLabel)}</div>` : ''}
                  ${p.plateNumber ? `<div style="font-size:12px;color:#6b7c88;">Plate ${esc(p.plateNumber)}</div>` : ''}
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td style="padding:12px 28px 8px;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e5edf2;border-radius:10px;overflow:hidden;">
              <tr style="background:#f7fafc;">
                <th align="left" style="padding:10px 12px;font-size:11px;color:#6b7c88;text-transform:uppercase;letter-spacing:0.06em;">Description</th>
                <th align="center" style="padding:10px 12px;font-size:11px;color:#6b7c88;text-transform:uppercase;letter-spacing:0.06em;">Qty</th>
                <th align="right" style="padding:10px 12px;font-size:11px;color:#6b7c88;text-transform:uppercase;letter-spacing:0.06em;">Rate</th>
                <th align="right" style="padding:10px 12px;font-size:11px;color:#6b7c88;text-transform:uppercase;letter-spacing:0.06em;">Amount</th>
              </tr>
              ${lineRows}
            </table>
          </td>
        </tr>
        <tr>
          <td style="padding:8px 28px 20px;" align="right">
            <table role="presentation" style="width:260px;">
              <tr><td style="padding:4px 0;font-size:13px;color:#6b7c88;">Labor</td><td style="padding:4px 0;font-size:13px;text-align:right;">${money(p.currency, p.laborTotal)}</td></tr>
              <tr><td style="padding:4px 0;font-size:13px;color:#6b7c88;">Parts</td><td style="padding:4px 0;font-size:13px;text-align:right;">${money(p.currency, p.partsTotal)}</td></tr>
              ${
                p.discountAmount > 0
                  ? `<tr><td style="padding:4px 0;font-size:13px;color:#6b7c88;">Discount</td><td style="padding:4px 0;font-size:13px;text-align:right;color:#b45309;">-${money(p.currency, p.discountAmount)}</td></tr>`
                  : ''
              }
              <tr><td style="padding:4px 0;font-size:13px;color:#6b7c88;">Tax (${p.taxRate}%)</td><td style="padding:4px 0;font-size:13px;text-align:right;">${money(p.currency, p.taxAmount)}</td></tr>
              <tr><td style="padding:10px 0 4px;font-size:15px;font-weight:700;border-top:1px solid #e5edf2;">Total</td><td style="padding:10px 0 4px;font-size:15px;font-weight:700;text-align:right;border-top:1px solid #e5edf2;">${money(p.currency, p.totalAmount)}</td></tr>
              <tr><td style="padding:4px 0;font-size:13px;color:#6b7c88;">Paid</td><td style="padding:4px 0;font-size:13px;text-align:right;">${money(p.currency, p.paidAmount)}</td></tr>
              <tr><td style="padding:4px 0;font-size:14px;font-weight:700;color:${accent === '#f59e0b' ? '#b45309' : accent};">Balance due</td><td style="padding:4px 0;font-size:14px;font-weight:700;text-align:right;color:${accent === '#f59e0b' ? '#b45309' : accent};">${money(p.currency, balance)}</td></tr>
            </table>
          </td>
        </tr>
        ${
          p.notes
            ? `<tr><td style="padding:0 28px 18px;"><div style="background:#f7fafc;border-radius:10px;padding:12px 14px;font-size:13px;color:#4b5c68;"><strong style="color:#16242f;">Notes</strong><br/>${esc(p.notes)}</div></td></tr>`
            : ''
        }
        <tr>
          <td style="padding:18px 28px 26px;border-top:1px solid #eef3f6;">
            <div style="font-size:13px;color:#4b5c68;line-height:1.5;">
              Thank you for trusting <strong>${esc(p.appName)}</strong> with your vehicle.
              We hope the service experience felt smooth from booking to delivery.
            </div>
            ${(p.supportEmail || p.supportPhone || p.companyAddress) ? `
            <div style="margin-top:12px;font-size:12px;color:#6b7c88;line-height:1.5;">
              ${p.companyAddress ? `${esc(p.companyAddress)}<br/>` : ''}
              ${[p.supportEmail, p.supportPhone].filter(Boolean).map(esc).join(' · ')}
            </div>` : ''}
          </td>
        </tr>
      </table>
      <div style="max-width:640px;margin-top:14px;font-size:11px;color:#8a9aa6;text-align:center;">
        This invoice was sent automatically by ${esc(p.appName)} Workshop Admin.
      </div>
    </td></tr>
  </table>
</body>
</html>`;

  return { subject, text, html };
}
