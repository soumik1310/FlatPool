// Runs tasks that share a key one at a time, so a join cannot slip in while a request is being confirmed.
// In-memory: correct for a single server process only.
const tails = new Map();

module.exports = async function withLock(key, task) {
  const run = (tails.get(key) || Promise.resolve()).then(task);
  const tail = run.catch(() => {});
  tails.set(key, tail);
  try {
    return await run;
  } finally {
    if (tails.get(key) === tail) tails.delete(key);
  }
};
