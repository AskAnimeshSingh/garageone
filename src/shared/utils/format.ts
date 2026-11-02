export function formatCurrency(amount: number, currency = 'SAR') {
  return new Intl.NumberFormat('en-SA', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(amount)
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value))
}

export function formatDateTime(value: string) {
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

export function fullName(first: string, second: string) {
  return `${first} ${second}`.trim()
}

export function calcLinesTotal(
  labor: Array<{ amount: number }>,
  parts: Array<{ amount: number }>,
  discountPercent: number,
) {
  const subtotal =
    labor.reduce((s, l) => s + l.amount, 0) + parts.reduce((s, p) => s + p.amount, 0)
  const discount = (subtotal * discountPercent) / 100
  return { subtotal, discount, total: Math.max(0, subtotal - discount) }
}

export function uid(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}
