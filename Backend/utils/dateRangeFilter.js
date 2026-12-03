/**
 * Builds a MongoDB `createdAt` filter from query params (`range`, `startDate`, `endDate`).
 * - When `startDate` and/or `endDate` ISO strings are supplied, uses exact client-aligned bounds.
 * - Otherwise parses `range` ('today', '7d', '30d', '90d', 'all').
 * Returns `null` when no date restriction should be applied.
 */
const buildCreatedAtFilter = (query = {}) => {
  const { range, period, startDate, endDate } = query;

  if (startDate || endDate) {
    const createdAt = {};
    if (startDate) {
      const parsedStart = new Date(startDate);
      if (!Number.isNaN(parsedStart.getTime())) {
        createdAt.$gte = parsedStart;
      }
    }
    if (endDate) {
      const parsedEnd = new Date(endDate);
      if (!Number.isNaN(parsedEnd.getTime())) {
        createdAt.$lte = parsedEnd;
      }
    }
    if (Object.keys(createdAt).length > 0) {
      return { createdAt };
    }
  }

  const rawRange = String(range || period || '').trim().toLowerCase();
  if (!rawRange || rawRange === 'all' || rawRange === 'alltime') {
    return null;
  }

  const now = new Date();
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);

  if (rawRange === 'today' || rawRange === '1d') {
    return { createdAt: { $gte: start, $lte: now } };
  }
  if (rawRange === '7d' || rawRange === '7days' || rawRange === 'week') {
    start.setDate(start.getDate() - 6);
    return { createdAt: { $gte: start, $lte: now } };
  }
  if (rawRange === '30d' || rawRange === '30days' || rawRange === 'month') {
    start.setDate(start.getDate() - 29);
    return { createdAt: { $gte: start, $lte: now } };
  }
  if (rawRange === '90d' || rawRange === '90days') {
    start.setDate(start.getDate() - 89);
    return { createdAt: { $gte: start, $lte: now } };
  }

  return null;
};

module.exports = { buildCreatedAtFilter };
