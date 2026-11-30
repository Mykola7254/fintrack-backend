// Від 7 до 15 цифр, допускаються "+" на початку, пробіли, дужки і дефіси
export const PHONE_PATTERN = /^\+?(?:[\s()-]*\d){7,15}[\s()-]*$/;

// "+380 (67) 123-45-67" → "+380671234567"
export function normalizePhone(phone: string): string {
    const digits = phone.replace(/\D/g, '');

    return phone.trim().startsWith('+') ? `+${digits}` : digits;
}
