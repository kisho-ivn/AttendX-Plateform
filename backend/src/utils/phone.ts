/**
 * Normalizes a Sri Lankan mobile number to +947XXXXXXXX.
 * Accepts 07XXXXXXXX, 7XXXXXXXX, 947XXXXXXXX, +947XXXXXXXX (spaces/dashes allowed).
 * Returns null when the number is not a valid Sri Lankan mobile number.
 */
export function normalizePhone(input: string): string | null {
  const cleaned = String(input).trim().replace(/[\s\-()]/g, "");
  let match: RegExpMatchArray | null;
  if ((match = cleaned.match(/^0(7\d{8})$/))) return `+94${match[1]}`;
  if ((match = cleaned.match(/^(7\d{8})$/))) return `+94${match[1]}`;
  if ((match = cleaned.match(/^94(7\d{8})$/))) return `+94${match[1]}`;
  if ((match = cleaned.match(/^\+94(7\d{8})$/))) return `+94${match[1]}`;
  return null;
}

/** "+94771234567" -> "077***4567" */
export function maskPhone(phone: string): string {
  const local = phone.startsWith("+94") ? `0${phone.slice(3)}` : phone;
  return `${local.slice(0, 3)}***${local.slice(-4)}`;
}

/** "Kabeshan R." -> "K******n R." (only the first word is masked) */
export function maskName(name: string): string {
  const [first = "", ...rest] = name.trim().split(/\s+/);
  const masked = first.length <= 2 ? first : `${first[0]}${"*".repeat(Math.min(first.length - 2, 6))}${first[first.length - 1]}`;
  return [masked, ...rest].join(" ");
}
