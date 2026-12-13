const { canTransition } = require('../utils/statusFlow');

describe('request status flow', () => {
  test.each([
    ['open', 'confirmed'],
    ['open', 'cancelled'],
    ['confirmed', 'completed'],
    ['confirmed', 'cancelled'],
  ])('%s -> %s is allowed', (from, to) => {
    expect(canTransition(from, to)).toBe(true);
  });

  test.each([
    ['open', 'completed'],
    ['completed', 'open'],
    ['completed', 'cancelled'],
    ['cancelled', 'open'],
    ['cancelled', 'confirmed'],
    ['confirmed', 'open'],
  ])('%s -> %s is blocked', (from, to) => {
    expect(canTransition(from, to)).toBe(false);
  });
});
