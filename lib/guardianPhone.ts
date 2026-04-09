/**
 * Normalize a Ghana phone number to E.164 (`+233XXXXXXXXX`).
 *
 * Accepted inputs:
 *   - `+233 24 123 4567` / `+233241234567`     → already international
 *   - `233 24 123 4567`                         → strip leading "+" missing
 *   - `2330241234567`                           → 13-digit form with extra 0
 *   - `024 123 4567` / `0241234567`             → local 10-digit format
 *   - `24 123 4567` / `241234567`               → local 9-digit (no leading 0)
 *
 * Returns null when no rule matches.
 */
export function formatGhanaPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  // +233XXXXXXXXX (12 digits after stripping the +)
  if (digits.startsWith('233') && digits.length === 12) return `+${digits}`;
  // 2330XXXXXXXXX (13 digits — international with extra leading 0)
  if (digits.startsWith('2330') && digits.length === 13) return `+233${digits.slice(4)}`;
  // 0XXXXXXXXX (10-digit local — drop leading 0, prepend +233)
  if (digits.startsWith('0') && digits.length === 10) return `+233${digits.slice(1)}`;
  // XXXXXXXXX (9-digit local — prepend +233)
  if (digits.length === 9) return `+233${digits}`;
  return null;
}
