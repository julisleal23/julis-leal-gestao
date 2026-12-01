export function normalizePhone(raw: string | null | undefined): string {
  if (!raw) return "";
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.length === 10 || digits.length === 11) digits = `55${digits}`;
  return digits;
}

// Brazilian mobiles may arrive from WhatsApp with or without the 9th digit.
export function phoneKeys(raw: string | null | undefined): string[] {
  const digits = normalizePhone(raw);
  if (!digits) return [];
  const keys = new Set([digits]);
  if (digits.startsWith("55") && (digits.length === 12 || digits.length === 13)) {
    const ddd = digits.slice(2, 4);
    const local = digits.slice(4);
    if (local.length === 9 && local.startsWith("9")) keys.add(`55${ddd}${local.slice(1)}`);
    if (local.length === 8 && /^[6-9]/.test(local)) keys.add(`55${ddd}9${local}`);
  }
  return [...keys];
}

export function samePhone(a: string | null | undefined, b: string | null | undefined): boolean {
  const keysB = new Set(phoneKeys(b));
  return phoneKeys(a).some((k) => keysB.has(k));
}

export function formatWhatsAppPhone(phone: string): string {
  const d = normalizePhone(phone);
  if (d.startsWith("55") && (d.length === 12 || d.length === 13)) {
    const ddd = d.slice(2, 4);
    const local = d.slice(4);
    const split = local.length === 9 ? 5 : 4;
    return `+55 (${ddd}) ${local.slice(0, split)}-${local.slice(split)}`;
  }
  return `+${d}`;
}
