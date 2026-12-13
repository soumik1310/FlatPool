const { normalizeSlabs, priceForCount } = require('../utils/slabPricing');

const slabs = [
  { minParticipants: 1, price: 500 },
  { minParticipants: 5, price: 400 },
  { minParticipants: 10, price: 300 },
];

describe('priceForCount', () => {
  test.each([
    [1, 500],
    [4, 500],
    [5, 400],
    [9, 400],
    [10, 300],
    [50, 300],
  ])('%i flats pay %i each', (count, expected) => {
    expect(priceForCount(slabs, count)).toBe(expected);
  });

  test('works with unsorted slabs', () => {
    expect(priceForCount([...slabs].reverse(), 6)).toBe(400);
  });

  test('rejects counts below 1', () => {
    expect(() => priceForCount(slabs, 0)).toThrow();
    expect(() => priceForCount(slabs, 2.5)).toThrow();
  });
});

describe('normalizeSlabs', () => {
  test('requires the first slab to start at 1', () => {
    expect(() => normalizeSlabs([{ minParticipants: 3, price: 100 }])).toThrow(/start at 1/);
  });

  test('rejects duplicate starts', () => {
    expect(() =>
      normalizeSlabs([{ minParticipants: 1, price: 100 }, { minParticipants: 1, price: 90 }])
    ).toThrow(/same participant count/);
  });

  test('rejects a price that rises with group size', () => {
    expect(() =>
      normalizeSlabs([{ minParticipants: 1, price: 100 }, { minParticipants: 5, price: 150 }])
    ).toThrow(/must not increase/);
  });

  test('rejects empty, zero and negative values', () => {
    expect(() => normalizeSlabs([])).toThrow();
    expect(() => normalizeSlabs([{ minParticipants: 1, price: 0 }])).toThrow();
    expect(() => normalizeSlabs([{ minParticipants: 0, price: 10 }])).toThrow();
  });
});
