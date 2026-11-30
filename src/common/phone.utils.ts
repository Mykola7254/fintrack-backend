// "+380 (67) 123-45-67" → "+380671234567"
export function normalizePhone(phone: string): string {
    const digits = phone.replace(/\D/g, '');

    return phone.trim().startsWith('+') ? `+${digits}` : digits;
}
