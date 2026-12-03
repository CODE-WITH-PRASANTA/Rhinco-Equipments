const mongoose = require('mongoose');
const CartState = require('../models/CartState');
const Product = require('../models/Product');
const { sendControllerError } = require('../middleware/errorHandler');

const resolveOwnerIdentity = (source = {}) => {
  const userId = String(source.userId || '').trim();
  const email = String(source.email || '').trim().toLowerCase();
  if (!userId && !email) {
    return null;
  }
  const ownerKey = userId ? `user:${userId}` : `email:${email}`;
  const orClauses = [{ ownerKey }];
  if (userId) orClauses.push({ userId });
  if (email) orClauses.push({ email });
  return { userId, email, ownerKey, query: { $or: orClauses } };
};

const getItemId = (item) => String(item?.productId || item?._id || item?.id || '').trim();

const sanitizeCartItems = (items = []) => {
  if (!Array.isArray(items)) return [];
  const byId = new Map();
  for (const raw of items) {
    const pid = getItemId(raw);
    if (!pid) continue;
    const qty = Math.max(1, Math.floor(Number(raw.quantity) || 1));
    const existing = byId.get(pid);
    if (existing) {
      existing.quantity += qty;
      continue;
    }
    const price = Math.max(0, Number(raw.price) || 0);
    byId.set(pid, {
      productId: pid,
      id: pid,
      _id: pid,
      name: String(raw.name || raw.title || 'Product').trim(),
      price,
      originalPrice: Math.max(price, Number(raw.originalPrice ?? raw.oldPrice ?? price) || 0),
      image: String(raw.image || '').trim(),
      category: String(raw.category || 'General').trim(),
      stockQuantity: Math.max(0, Number(raw.stockQuantity ?? 10) || 0),
      gst: Math.min(100, Math.max(0, Number(raw.gst) || 0)),
      igst: Math.min(100, Math.max(0, Number(raw.igst) || 0)),
      quantity: qty,
    });
  }
  return [...byId.values()];
};

const sanitizeWishlistItems = (items = []) => {
  if (!Array.isArray(items)) return [];
  const byId = new Map();
  for (const raw of items) {
    const pid = getItemId(raw);
    if (!pid || byId.has(pid)) continue;
    const price = Math.max(0, Number(raw.price ?? raw.finalPrice) || 0);
    const stock = Math.max(0, Number(raw.stockQuantity ?? 10) || 0);
    byId.set(pid, {
      productId: pid,
      id: pid,
      _id: pid,
      name: String(raw.name || raw.title || 'Product').trim(),
      price,
      oldPrice: Math.max(price, Number(raw.oldPrice ?? raw.regularPrice ?? price) || 0),
      image: String(raw.image || '').trim(),
      category: String(raw.category || 'General').trim(),
      description: String(raw.description || '').slice(0, 500),
      stockQuantity: stock,
      inStock: stock > 0,
      gst: Math.min(100, Math.max(0, Number(raw.gst) || 0)),
      igst: Math.min(100, Math.max(0, Number(raw.igst) || 0)),
    });
  }
  return [...byId.values()];
};

const mergeCartLists = (serverItems = [], guestItems = []) => {
  const merged = new Map();
  for (const item of sanitizeCartItems(serverItems)) {
    merged.set(item.productId, { ...item });
  }
  for (const gItem of sanitizeCartItems(guestItems)) {
    const existing = merged.get(gItem.productId);
    if (existing) {
      existing.quantity = Math.max(existing.quantity, gItem.quantity);
    } else {
      merged.set(gItem.productId, { ...gItem });
    }
  }
  return [...merged.values()];
};

const mergeWishlistLists = (serverItems = [], guestItems = []) => {
  const merged = new Map();
  for (const item of sanitizeWishlistItems(serverItems)) {
    merged.set(item.productId, { ...item });
  }
  for (const gItem of sanitizeWishlistItems(guestItems)) {
    if (!merged.has(gItem.productId)) {
      merged.set(gItem.productId, { ...gItem });
    }
  }
  return [...merged.values()];
};

/**
 * Keeps saved cart & wishlist items aligned with live DB pricing, GST/IGST, title, image, and stock.
 */
const enrichWithLiveProducts = async (cartItems = [], wishlistItems = []) => {
  const allIds = new Set();
  for (const item of [...cartItems, ...wishlistItems]) {
    if (mongoose.Types.ObjectId.isValid(item.productId)) {
      allIds.add(item.productId);
    }
  }
  if (allIds.size === 0) {
    return { cartItems, wishlistItems };
  }

  const products = await Product.find({ _id: { $in: [...allIds] } }).select(
    'title price finalPrice discount gst igst stockQuantity images category'
  );
  const byId = new Map(products.map((p) => [String(p._id), p]));

  const enrichItem = (item, isWishlist = false) => {
    const live = byId.get(item.productId);
    if (!live) return item;
    const base =
      live.finalPrice !== undefined && live.finalPrice !== null
        ? Number(live.finalPrice)
        : Math.max(0, Number(live.price || 0) - (Number(live.price || 0) * (Number(live.discount) || 0)) / 100);
    const regular = Math.max(base, Number(live.price || base));
    const stock = Math.max(0, Number(live.stockQuantity ?? 0));
    const primaryImage = Array.isArray(live.images) && live.images[0] ? live.images[0] : item.image;

    if (isWishlist) {
      return {
        ...item,
        name: live.title || item.name,
        price: base,
        oldPrice: regular,
        image: primaryImage,
        category: live.category || item.category,
        stockQuantity: stock,
        inStock: stock > 0,
        gst: Number(live.gst || 0),
        igst: Number(live.igst || 0),
      };
    }

    return {
      ...item,
      name: live.title || item.name,
      price: base,
      originalPrice: regular,
      image: primaryImage,
      category: live.category || item.category,
      stockQuantity: stock,
      gst: Number(live.gst || 0),
      igst: Number(live.igst || 0),
    };
  };

  return {
    cartItems: cartItems.map((i) => enrichItem(i, false)),
    wishlistItems: wishlistItems.map((i) => enrichItem(i, true)),
  };
};

// @desc    Get user's persisted cart and wishlist enriched with live catalog values
// @route   GET /api/cart
exports.getUserCartState = async (req, res) => {
  try {
    const identity = resolveOwnerIdentity(req.query);
    if (!identity) {
      return res.status(400).json({
        success: false,
        message: 'userId or email is required to load cart',
      });
    }

    const doc = await CartState.findOne(identity.query);
    if (!doc) {
      return res.json({
        success: true,
        data: { cartItems: [], wishlistItems: [] },
      });
    }

    const enriched = await enrichWithLiveProducts(doc.cartItems, doc.wishlistItems);
    res.json({
      success: true,
      data: enriched,
    });
  } catch (error) {
    console.error('Error loading user cart state:', error);
    return sendControllerError(res, error, 'Could not load saved cart');
  }
};

// @desc    Save or merge user's persisted cart and wishlist
// @route   PUT /api/cart
exports.syncUserCartState = async (req, res) => {
  try {
    const identity = resolveOwnerIdentity(req.body);
    if (!identity) {
      return res.status(400).json({
        success: false,
        message: 'userId or email is required to save cart',
      });
    }

    const existing = await CartState.findOne(identity.query);
    let nextCart = existing ? [...existing.cartItems] : [];
    let nextWishlist = existing ? [...existing.wishlistItems] : [];

    if (Array.isArray(req.body.cartItems)) {
      nextCart = sanitizeCartItems(req.body.cartItems);
    } else if (Array.isArray(req.body.mergeGuestCart)) {
      nextCart = mergeCartLists(nextCart, req.body.mergeGuestCart);
    }

    if (Array.isArray(req.body.wishlistItems)) {
      nextWishlist = sanitizeWishlistItems(req.body.wishlistItems);
    } else if (Array.isArray(req.body.mergeGuestWishlist)) {
      nextWishlist = mergeWishlistLists(nextWishlist, req.body.mergeGuestWishlist);
    }

    const enriched = await enrichWithLiveProducts(nextCart, nextWishlist);

    const saved = await CartState.findOneAndUpdate(
      identity.query,
      {
        $set: {
          ownerKey: existing?.ownerKey || identity.ownerKey,
          userId: identity.userId || existing?.userId || '',
          email: identity.email || existing?.email || '',
          cartItems: enriched.cartItems,
          wishlistItems: enriched.wishlistItems,
        },
      },
      { upsert: true, new: true }
    );

    res.json({
      success: true,
      data: {
        cartItems: saved.cartItems,
        wishlistItems: saved.wishlistItems,
      },
    });
  } catch (error) {
    console.error('Error syncing user cart state:', error);
    return sendControllerError(res, error, 'Could not save cart changes');
  }
};
