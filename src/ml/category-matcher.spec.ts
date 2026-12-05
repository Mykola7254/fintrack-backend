import { matchCategory } from './category-matcher.js';

describe('matchCategory', () => {
  const categories = [
    { id: 1, name: 'Продукти' },
    { id: 2, name: 'Кафе та ресторани' },
    { id: 4, name: "Здоров'я" },
    { id: 9, name: 'Інше' },
  ];

  it('matches the same name ignoring case', () => {
    expect(matchCategory('продукти', categories)?.id).toBe(1);
  });

  it('maps ML names that differ from the database', () => {
    expect(matchCategory('Ресторани та кафе', categories)?.id).toBe(2);
  });

  it('treats different apostrophes as equal', () => {
    expect(matchCategory('Здоров’я', categories)?.id).toBe(4);
  });

  it('falls back to "Інше" for unknown or empty names', () => {
    expect(matchCategory('Космос', categories)?.id).toBe(9);
    expect(matchCategory(undefined, categories)?.id).toBe(9);
  });

  it('returns null when there is no fallback', () => {
    expect(matchCategory('Космос', [{ id: 1, name: 'Продукти' }])).toBeNull();
  });
});
