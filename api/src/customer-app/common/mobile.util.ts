/** Normalize mobile to digits-only (keep leading country code if present). */
export function normalizeMobile(raw: string): string {
  const trimmed = String(raw ?? '').trim();
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';
  return hasPlus ? `+${digits}` : digits;
}

export function mobilesMatch(a: string, b: string): boolean {
  const na = normalizeMobile(a).replace(/^\+/, '');
  const nb = normalizeMobile(b).replace(/^\+/, '');
  if (!na || !nb) return false;
  return na === nb || na.endsWith(nb) || nb.endsWith(na);
}
