const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema(
  {
    productId: {
      type: String,
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    price: {
      type: Number,
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    image: {
      type: String,
      default: '',
    },
    category: {
      type: String,
      default: '',
    },
    gst: {
      type: Number,
      default: 0,
    },
    igst: {
      type: Number,
      default: 0,
    },
  },
  { _id: false }
);

const deliveryAddressSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    phone: { type: String, required: true },
    village: { type: String, default: '' },
    district: { type: String, default: '' },
    state: { type: String, default: '' },
    pincode: { type: String, default: '' },
    type: { type: String, default: 'Farm Delivery' },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    razorpayOrderId: {
      type: String,
      default: '',
      trim: true,
    },
    razorpayPaymentId: {
      type: String,
      default: '',
      trim: true,
    },
    razorpaySignature: {
      type: String,
      default: '',
    },
    paymentStatus: {
      type: String,
      enum: ['paid', 'pending', 'failed'],
      default: 'paid',
    },
    paymentFailureReason: {
      type: String,
      default: '',
      trim: true,
    },
    paymentFailureCode: {
      type: String,
      default: '',
      trim: true,
    },
    paymentMethod: {
      type: String,
      default: 'Razorpay Online',
    },
    orderStatus: {
      type: String,
      enum: [
        'Order Placed',
        'Pending',
        'Confirmed',
        'Processing',
        'Dispatched',
        'Shipped',
        'Out for Delivery',
        'Delivered',
        'Cancelled',
      ],
      default: 'Processing',
    },
    invoiceNumber: {
      type: String,
      default: '',
    },
    deliveredAt: {
      type: Date,
      default: null,
    },
    // Shipping & Delivery Tracking Details
    trackingId: {
      type: String,
      default: '',
      trim: true,
    },
    courierPartner: {
      type: String,
      default: '',
      trim: true,
    },
    currentCourierHub: {
      type: String,
      default: '',
      trim: true,
    },
    expectedDeliveryDate: {
      type: String,
      default: '',
      trim: true,
    },
    deliveryAgentNumber: {
      type: String,
      default: '',
      trim: true,
    },
    currentHub: {
      type: String,
      default: '',
      trim: true,
    },
    dateOfDelivery: {
      type: String,
      default: '',
      trim: true,
    },
    user: {
      userId: { type: String, default: '' },
      name: { type: String, default: '' },
      email: { type: String, default: '' },
      phone: { type: String, default: '' },
    },
    items: {
      type: [orderItemSchema],
      required: true,
      validate: [val => val.length > 0, 'Order must contain at least one product'],
    },
    deliveryAddress: {
      type: deliveryAddressSchema,
      required: true,
    },
    subtotal: {
      type: Number,
      required: true,
      default: 0,
    },
    discount: {
      type: Number,
      default: 0,
    },
    gstAmount: {
      type: Number,
      default: 0,
    },
    igstAmount: {
      type: Number,
      default: 0,
    },
    taxAmount: {
      type: Number,
      default: 0,
    },
    coupon: {
      type: String,
      default: '',
    },
    totalAmount: {
      type: Number,
      required: true,
    },
    currency: {
      type: String,
      default: 'INR',
    },
  },
  {
    timestamps: true,
  }
);

orderSchema.index(
  { razorpayOrderId: 1 },
  {
    unique: true,
    partialFilterExpression: { razorpayOrderId: { $type: 'string', $gt: '' } },
    name: 'razorpayOrderId_unique_partial',
  }
);
orderSchema.index({ createdAt: -1 });
orderSchema.index({ paymentStatus: 1, createdAt: -1 });
orderSchema.index({ paymentStatus: 1, updatedAt: -1 });
orderSchema.index({ 'user.userId': 1 });
orderSchema.index({ 'user.email': 1 });

module.exports = mongoose.model('Order', orderSchema);
