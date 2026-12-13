// Slab pricing: the per-flat price depends on how many flats join.
// Example: [{ minParticipants: 1, price: 500 }, { minParticipants: 5, price: 400 }, { minParticipants: 10, price: 300 }]

function normalizeSlabs(slabs) {
  if (!Array.isArray(slabs) || slabs.length === 0) {
    throw new Error('At least one price slab is required');
  }

  const sorted = slabs
    .map((s) => ({ minParticipants: Number(s.minParticipants), price: Number(s.price) }))
    .sort((a, b) => a.minParticipants - b.minParticipants);

  sorted.forEach((s) => {
    if (!Number.isInteger(s.minParticipants) || s.minParticipants < 1) {
      throw new Error('Each slab needs a whole number of participants, at least 1');
    }
    if (!Number.isFinite(s.price) || s.price <= 0) {
      throw new Error('Each slab needs a price greater than 0');
    }
  });

  if (sorted[0].minParticipants !== 1) {
    throw new Error('The first slab must start at 1 participant so every group size has a price');
  }

  for (let i = 1; i < sorted.length; i += 1) {
    if (sorted[i].minParticipants === sorted[i - 1].minParticipants) {
      throw new Error('Two slabs cannot start at the same participant count');
    }
    if (sorted[i].price > sorted[i - 1].price) {
      throw new Error('Price must not increase as more flats join');
    }
  }

  return sorted;
}

function priceForCount(slabs, count) {
  if (!Number.isInteger(count) || count < 1) {
    throw new Error('Participant count must be at least 1');
  }
  let price = null;
  normalizeSlabs(slabs).forEach((s) => {
    if (count >= s.minParticipants) price = s.price;
  });
  return price;
}

module.exports = { normalizeSlabs, priceForCount };
