/** System accounts that cannot be deactivated, role-changed, or deleted. */
export const PROTECTED_USER_EMAILS = new Set(['superadmin@gmail.com']);

export function isProtectedUserEmail(email: string): boolean {
  return PROTECTED_USER_EMAILS.has(email.trim().toLowerCase());
}
