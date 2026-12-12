export const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates whether string is in YYYY-MM-DD format.
 */
export function isValidDateString(date: string): boolean {
  if (!DATE_REGEX.test(date)) return false;
  const d = new Date(date);
  return !isNaN(d.getTime());
}
