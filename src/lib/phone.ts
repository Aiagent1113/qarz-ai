/**
 * Normalizes Uzbek and international phone numbers to canonical E.164 format (+998XXXXXXXXX).
 * Returns null when the input cannot represent a valid phone number.
 */
export function normalizePhoneUz(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return null;

  // Uzbek numbers starting with 998 must be strictly 12 digits (+998 + 9 digits)
  if (digits.startsWith("998")) {
    return digits.length === 12 ? `+${digits}` : null;
  }

  // Uzbek 9-digit local format: 901234567 -> +998901234567
  if (!hasPlus && digits.length === 9) {
    return `+998${digits}`;
  }

  // International E.164 (10 to 15 digits)
  if (hasPlus && digits.length >= 10 && digits.length <= 15) {
    return `+${digits}`;
  }

  return null;
}

/**
 * Formats a phone number with middle digits masked for safer display.
 */
export function maskPhone(raw: string | null | undefined): string {
  const norm = normalizePhoneUz(raw);
  if (!norm) return "";
  if (norm.startsWith("+998") && norm.length === 13) {
    return `+998 ${norm.slice(4, 6)} *** ** ${norm.slice(11, 13)}`;
  }
  return `${norm.slice(0, 4)}***${norm.slice(-2)}`;
}
