const Review = require('../models/Review');

/**
 * Aggregates real approved review statistics from the Review collection
 * keyed by both productId and normalized productOrItem name.
 */
const getApprovedReviewStats = async () => {
  const approvedReviews = await Review.find({ status: 'Approved' })
    .select('productId productOrItem rating')
    .lean();

  const byId = new Map();
  const byName = new Map();

  for (const rev of approvedReviews) {
    const ratingVal = Number(rev.rating);
    if (isNaN(ratingVal) || ratingVal <= 0) continue;

    if (rev.productId) {
      const idKey = String(rev.productId).trim();
      if (idKey) {
        if (!byId.has(idKey)) byId.set(idKey, []);
        byId.get(idKey).push(rev);
      }
    }

    if (rev.productOrItem) {
      const nameKey = String(rev.productOrItem).trim().toLowerCase();
      if (nameKey) {
        if (!byName.has(nameKey)) byName.set(nameKey, []);
        byName.get(nameKey).push(rev);
      }
    }
  }

  return { byId, byName };
};

/**
 * Resolves real { rating, reviews } for a given product or machinery document.
 * Deduplicates reviews matched by both productId and productOrItem.
 */
const resolveItemReviewStats = (item, stats) => {
  if (!item || !stats) return { rating: 0, reviews: 0 };

  const idKey = String(item._id || item.id || '').trim();
  const nameKey = String(item.title || item.name || '').trim().toLowerCase();

  const matchedById = idKey ? stats.byId.get(idKey) || [] : [];
  const matchedByName = nameKey ? stats.byName.get(nameKey) || [] : [];

  const uniqueReviews = new Map();
  for (const rev of matchedById) {
    uniqueReviews.set(String(rev._id), Number(rev.rating));
  }
  for (const rev of matchedByName) {
    uniqueReviews.set(String(rev._id), Number(rev.rating));
  }

  const count = uniqueReviews.size;
  if (count === 0) {
    return { rating: 0, reviews: 0 };
  }

  let sum = 0;
  for (const r of uniqueReviews.values()) {
    sum += r;
  }

  return {
    rating: Number((sum / count).toFixed(1)),
    reviews: count,
  };
};

module.exports = {
  getApprovedReviewStats,
  resolveItemReviewStats,
};
