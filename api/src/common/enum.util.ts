/** Map Prisma SCREAMING_SNAKE enums to frontend snake_case strings. */
export function enumToApi(value: string): string {
  return value.toLowerCase();
}

/** Accept lowercase snake or SCREAMING_SNAKE and return Prisma enum string. */
export function enumFromApi<T extends string>(
  value: string,
  allowed: readonly T[],
): T {
  const normalized = value.trim().toUpperCase().replace(/-/g, '_') as T;
  if (allowed.includes(normalized)) return normalized;
  throw new Error(`Invalid enum value: ${value}`);
}

export function isoDate(d: Date | string | null | undefined): string {
  if (!d) return '';
  if (typeof d === 'string') return d.includes('T') ? d : d;
  return d.toISOString();
}

export function dateOnly(d: Date | string): string {
  if (typeof d === 'string') return d.slice(0, 10);
  return d.toISOString().slice(0, 10);
}
