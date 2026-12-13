const STATUSES = ['open', 'confirmed', 'completed', 'cancelled'];

const TRANSITIONS = {
  open: ['confirmed', 'cancelled'],
  confirmed: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

const canTransition = (from, to) => (TRANSITIONS[from] || []).includes(to);

module.exports = { STATUSES, TRANSITIONS, canTransition };
