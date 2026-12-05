import type { Category } from '../categories/entities/category.entity.js';

// Назви, якими ML-сервіс називає категорії інакше, ніж наша БД
const ALIASES: Record<string, string> = {
    'ресторани та кафе': 'кафе та ресторани',
};

function normalize(name: string): string {
    return name
        .toLowerCase()
        .replace(/[’ʼ`´]/g, "'")
        .replace(/\s+/g, ' ')
        .trim();
}

// Знаходить серед доступних категорій ту, що відповідає назві з ML; інакше «Інше»
export function matchCategory<T extends Pick<Category, 'name'>>(
    name: string | undefined,
    categories: T[],
): T | null {
    const byName = new Map(categories.map((c) => [normalize(c.name), c]));

    if (name) {
        const key = normalize(name);
        const found = byName.get(ALIASES[key] ?? key) ?? byName.get(key);

        if (found) {
            return found;
        }
    }

    return byName.get('інше') ?? null;
}
