/**
 * Valid Ghana MOBILE network prefixes in international format (i.e. the
 * first two digits of the 9-digit local number, AFTER the country code +
 * trunk-0 are stripped). In national format these are 020, 023, 024, 025,
 * 026, 027, 050, 054, 055, 056, 057, 059.
 *
 * Source (web search, April 2026):
 *   - MTN:        024, 025, 054, 055, 059
 *   - Telecel (formerly Vodafone): 020, 050
 *   - AirtelTigo: 026, 027, 056, 057
 *   - Glo:        023
 *
 * We deliberately EXCLUDE landlines (030–037) — guardian alerts go out via
 * SMS and SMS-to-landline doesn't work in Ghana. Surfline (062) is also
 * excluded; it's a 4G-only data network with no voice/SMS service.
 *
 * Why prefix validation matters: without it, a foreign 10-digit number that
 * happens to start with 0 (e.g. a Nigerian or US number stored locally)
 * would silently pass the length check and get reformatted as `+233<garbage>`.
 * Arkesel would then either bounce the SMS or send it to a non-existent
 * Ghana number — bad for an emergency alert system.
 */
const GHANA_MOBILE_PREFIXES = new Set([
  // MTN
  '24', '25', '54', '55', '59',
  // Telecel (formerly Vodafone)
  '20', '50',
  // AirtelTigo
  '26', '27', '56', '57',
  // Glo
  '23',
]);

function hasValidGhanaMobilePrefix(nineDigitLocal: string): boolean {
  return (
    nineDigitLocal.length === 9 &&
    GHANA_MOBILE_PREFIXES.has(nineDigitLocal.slice(0, 2))
  );
}

/**
 * Normalize a Ghana mobile phone number to E.164 (`+233XXXXXXXXX`).
 *
 * Two-stage validation:
 *   1. Reduce ANY accepted input shape to a 9-digit local form
 *   2. Verify those 9 digits start with a known Ghana mobile prefix
 *
 * All non-digit characters are stripped before matching, so hyphens,
 * spaces, dots, parentheses, and any other separator characters are tolerated.
 *
 * Accepted input shapes (after stripping non-digits):
 *   - `+233XXXXXXXXX`     12 digits, leading 233 — international
 *   - `00233XXXXXXXXX`    14 digits, "00" intl dialing prefix
 *   - `2330XXXXXXXXX`     13 digits, country code with redundant trunk 0
 *   - `0XXXXXXXXX`        10 digits, local format with trunk 0  (only if no `+`)
 *   - `XXXXXXXXX`         9 digits, local without trunk 0       (only if no `+`)
 *
 * Why the local-form rules require `!hasPlusPrefix`: if the user explicitly
 * typed a `+`, they signaled INTERNATIONAL intent. An incomplete `+233 24 1234`
 * strips to `233241234` (9 digits) — without the gate this would silently
 * fall through to the 9-digit-local rule, get interpreted as Glo (`23X...`),
 * and produce a `+233233241234` the user never typed. Gating local-form
 * matching on the absence of `+` makes the function reject incomplete
 * international forms instead of silently rewriting them.
 *
 * Returns null when:
 *   - No length/prefix shape matches (foreign number, typo, or incomplete)
 *   - The 9-digit local form doesn't start with a known Ghana mobile prefix
 *     (e.g. landline, unallocated range, or a foreign number that
 *     coincidentally has the right length)
 *
 * The caller can use `isLikelyNonGhanaPhone` to distinguish between an
 * obvious foreign number (`+1...`, `+44...`) and a malformed Ghana attempt.
 */
export function formatGhanaPhone(raw: string): string | null {
  // Capture the `+` signal from the RAW input before we strip non-digits.
  // We need this to disambiguate "the user explicitly typed an international
  // number" from "the user typed a local one" — the digit string alone can't
  // tell us which, and a wrong guess can produce a phone number the user
  // didn't type (see the function-level docstring for the exact failure mode).
  const hasPlusPrefix = raw.trim().startsWith('+');
  const digits = raw.replace(/\D/g, '');

  // Reduce every accepted shape to a single 9-digit local form, then validate
  // the prefix in one place at the end. Order matters — check the longer
  // prefixes first so e.g. "00233..." doesn't get matched by the bare "233..."
  // rule.
  let local: string | null = null;
  if (digits.startsWith('00233') && digits.length === 14) {
    // 00 international dialing prefix + Ghana code
    local = digits.slice(5);
  } else if (digits.startsWith('2330') && digits.length === 13) {
    // Country code + redundant trunk 0 + 9-digit local. Common typo from
    // people copy-pasting the local form after the country code.
    local = digits.slice(4);
  } else if (digits.startsWith('233') && digits.length === 12) {
    // Canonical international form
    local = digits.slice(3);
  } else if (!hasPlusPrefix && digits.startsWith('0') && digits.length === 10) {
    // Local trunk format. Gated on !hasPlusPrefix so a `+` typo doesn't fall
    // through to here and misinterpret an incomplete international number.
    local = digits.slice(1);
  } else if (!hasPlusPrefix && digits.length === 9) {
    // Bare 9-digit local form. Same gating reason as above.
    local = digits;
  }

  if (!local || !hasValidGhanaMobilePrefix(local)) return null;
  return `+233${local}`;
}

/**
 * Returns true if the input clearly looks like a non-Ghana international
 * phone number (e.g. `+1 555 123 4567`, `+44 20 ...`, `001 555...`).
 *
 * Used at contact-pick time so we can give the user a specific "only Ghana
 * numbers are supported" message instead of the generic "invalid phone"
 * error. We're conservative — we only return true when we're CONFIDENT the
 * number belongs to another country, not just when `formatGhanaPhone` fails.
 * A malformed Ghana number (e.g. wrong length) returns false here so the
 * user gets the generic "fix your formatting" message instead.
 */
export function isLikelyNonGhanaPhone(raw: string): boolean {
  // If we can normalize it as a Ghana number, it's not non-Ghana.
  if (formatGhanaPhone(raw) !== null) return false;
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, '');
  // `+CC...` where CC is not 233 → another country
  if (trimmed.startsWith('+') && digits.length >= 8 && !digits.startsWith('233')) {
    return true;
  }
  // `00CC...` international dialing prefix to a non-233 country
  if (digits.startsWith('00') && !digits.startsWith('00233') && digits.length >= 9) {
    return true;
  }
  return false;
}
