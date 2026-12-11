const mongoose = require('mongoose');

const savedCartItemSchema = new mongoose.Schema(
  {
    productId: { type: String, required: true, trim: true },
    id: { type: String, trim: true },
    _id: { type: String, trim: true },
    name: { type: String, default: 'Product', trim: true },
    price: { type: Number, default: 0, min: 0 },
    originalPrice: { type: Number, default: 0, min: 0 },
    image: { type: String, default: '' },
    category: { type: String, default: 'General' },
    stockQuantity: { type: Number, default: 10, min: 0 },
    gst: { type: Number, default: 0, min: 0, max: 100 },
    igst: { type: Number, default: 0, min: 0, max: 100 },
    quantity: { type: Number, default: 1, min: 1 },
  },
  { _id: false }
);

const savedWishlistItemSchema = new mongoose.Schema(
  {
    productId: { type: String, required: true, trim: true },
    id: { type: String, trim: true },
    _id: { type: String, trim: true },
    name: { type: String, default: 'Product', trim: true },
    price: { type: Number, default: 0, min: 0 },
    oldPrice: { type: Number, default: 0, min: 0 },
    image: { type: String, default: '' },
    category: { type: String, default: 'General' },
    description: { type: String, default: '' },
    stockQuantity: { type: Number, default: 10, min: 0 },
    inStock: { type: Boolean, default: true },
    gst: { type: Number, default: 0, min: 0, max: 100 },
    igst: { type: Number, default: 0, min: 0, max: 100 },
  },
  { _id: false }
);

const cartStateSchema = new mongoose.Schema(
  {
    ownerKey: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    userId: {
      type: String,
      default: '',
      trim: true,
      index: true,
    },
    email: {
      type: String,
      default: '',
      lowercase: true,
      trim: true,
      index: true,
    },
    cartItems: {
      type: [savedCartItemSchema],
      default: [],
    },
    wishlistItems: {
      type: [savedWishlistItemSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('CartState', cartStateSchema);
