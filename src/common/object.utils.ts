// Поля DTO, яких не було в запиті, мають значення undefined — їх не копіюємо
export function definedOnly<T extends object>(dto: T): Partial<T> {
    return Object.fromEntries(
        Object.entries(dto).filter(([, value]) => value !== undefined),
    ) as Partial<T>;
}
