// "YYYY-MM-DD" → локальна північ (з можливим зсувом у днях); дата з часом — як є
export function parseDate(value: string, dayOffset = 0): Date {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

    if (!match) {
        return new Date(value);
    }

    return new Date(
        Number(match[1]),
        Number(match[2]) - 1,
        Number(match[3]) + dayOffset,
    );
}

export function formatDate(date: Date): string {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${date.getFullYear()}-${month}-${day}`;
}

export function formatMonth(date: Date): string {
    return formatDate(date).slice(0, 7);
}

export function startOfDay(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date: Date, days: number): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

export function toCents(value: string | number | null | undefined): number {
    return Math.round(Number(value ?? 0) * 100);
}

export function fromCents(cents: number): string {
    return (cents / 100).toFixed(2);
}
