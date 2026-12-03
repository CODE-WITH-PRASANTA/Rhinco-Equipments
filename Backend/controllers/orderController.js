const crypto = require('crypto');
const mongoose = require('mongoose');
const Order = require('../models/Order');
const Product = require('../models/Product');
const { invalidateCache } = require('../utils/responseCache');
const { sendControllerError } = require('../middleware/errorHandler');
const { buildCreatedAtFilter } = require('../utils/dateRangeFilter');

const escapeRegex = (val = '') => String(val).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Atomically decrement product stock when a paid order is newly confirmed
const decrementStockForPaidItems = async (items = []) => {
  let stockChanged = false;
  for (const item of items) {
    const pid = String(item.productId || '');
    const qty = Math.max(1, Number(item.quantity) || 1);
    if (!mongoose.Types.ObjectId.isValid(pid)) continue;

    // Only decrement up to available stock so inventory never goes negative
    const updatedProduct = await Product.findOneAndUpdate(
      { _id: pid, stockQuantity: { $gte: qty } },
      { $inc: { stockQuantity: -qty } },
      { new: true }
    );

    if (updatedProduct) {
      stockChanged = true;
      const nextStatus = updatedProduct.stockQuantity <= 0 ? 'Out of Stock' : 'In Stock';
      if (updatedProduct.stockStatus !== nextStatus) {
        await Product.updateOne({ _id: pid }, { $set: { stockStatus: nextStatus } });
      }
    } else {
      // If requested qty exceeded remaining stock after gateway payment, clamp remaining to 0
      const clamped = await Product.findOneAndUpdate(
        { _id: pid, stockQuantity: { $gt: 0 } },
        { $set: { stockQuantity: 0, stockStatus: 'Out of Stock' } },
        { new: true }
      );
      if (clamped) stockChanged = true;
    }
  }
  if (stockChanged) {
    invalidateCache('products');
  }
};

// Resolve order by custom orderId (RHE-ORD-... / ORD-RH-...) or Mongo _id
const findOrderByParam = async (id = '') => {
  const cleanId = String(id).trim();
  if (!cleanId) return null;
  if (cleanId.startsWith('RHE-ORD-') || cleanId.startsWith('ORD-RH-')) {
    return Order.findOne({ orderId: cleanId });
  }
  if (mongoose.Types.ObjectId.isValid(cleanId)) {
    return Order.findById(cleanId);
  }
  return Order.findOne({ orderId: cleanId });
};

const roundCurrency = (val) => Math.round((Number(val) || 0) * 100) / 100;

// Shared helper to normalize order line items, delivery address, tax totals, and user snapshot
const sanitizeOrderSnapshot = ({
  items = [],
  deliveryAddress = {},
  subtotal,
  discount = 0,
  gstAmount,
  igstAmount,
  taxAmount,
  coupon = '',
  totalAmount,
  user = {},
}) => {
  const formattedItems = (Array.isArray(items) ? items : []).map((item) => ({
    productId: String(item.productId || item._id || item.id || `PRD-${Date.now()}`),
    title: String(item.title || item.name || 'Agri Equipment').trim(),
    price: Number(item.price) || 0,
    quantity: Math.max(1, Number(item.quantity) || 1),
    image: item.image || (Array.isArray(item.images) && item.images[0]) || '',
    category: item.category || 'General Equipment',
    gst: Math.max(0, Number(item.gst) || 0),
    igst: Math.max(0, Number(item.igst) || 0),
  }));

  const cleanAddress = {
    name: String(deliveryAddress?.name || user?.name || 'Customer').trim(),
    phone: String(deliveryAddress?.phone || user?.phone || 'N/A').trim(),
    village: String(deliveryAddress?.village || '').trim(),
    district: String(deliveryAddress?.district || '').trim(),
    state: String(deliveryAddress?.state || '').trim(),
    pincode: String(deliveryAddress?.pincode || '').trim(),
    type: deliveryAddress?.type || 'Farm Delivery',
  };

  const calculatedSubtotal =
    Number(subtotal) ||
    formattedItems.reduce((acc, curr) => acc + curr.price * curr.quantity, 0);
  const discountNum = Math.max(0, Number(discount) || 0);
  const discountRatio =
    calculatedSubtotal > 0
      ? Math.max(0, calculatedSubtotal - discountNum) / calculatedSubtotal
      : 1;

  const computedTax = formattedItems.reduce(
    (acc, item) => {
      const lineNet = item.price * item.quantity * discountRatio;
      acc.gst += (lineNet * item.gst) / 100;
      acc.igst += (lineNet * item.igst) / 100;
      return acc;
    },
    { gst: 0, igst: 0 }
  );

  const resolvedGstAmount =
    gstAmount !== undefined && !isNaN(Number(gstAmount))
      ? roundCurrency(gstAmount)
      : roundCurrency(computedTax.gst);
  const resolvedIgstAmount =
    igstAmount !== undefined && !isNaN(Number(igstAmount))
      ? roundCurrency(igstAmount)
      : roundCurrency(computedTax.igst);
  const resolvedTaxAmount =
    taxAmount !== undefined && !isNaN(Number(taxAmount))
      ? roundCurrency(taxAmount)
      : roundCurrency(resolvedGstAmount + resolvedIgstAmount);

  const calculatedTotal =
    Number(totalAmount) ||
    Math.max(0, roundCurrency(calculatedSubtotal - discountNum + resolvedTaxAmount));

  return {
    formattedItems,
    cleanAddress,
    subtotal: roundCurrency(calculatedSubtotal),
    discount: roundCurrency(discountNum),
    gstAmount: resolvedGstAmount,
    igstAmount: resolvedIgstAmount,
    taxAmount: resolvedTaxAmount,
    coupon: coupon || '',
    totalAmount: roundCurrency(calculatedTotal),
    user: {
      userId: String(user?.id || user?._id || user?.userId || ''),
      name: String(user?.name || cleanAddress.name || '').trim(),
      email: String(user?.email || '').trim().toLowerCase(),
      phone: String(user?.phone || cleanAddress.phone || '').trim(),
    },
  };
};

// @desc    Create Razorpay Order
// @route   POST /api/orders/razorpay-order
exports.createRazorpayOrder = async (req, res) => {
  try {
    const { amount, currency = 'INR', receipt, items } = req.body;

    const numAmount = Number(amount);
    if (!numAmount || isNaN(numAmount) || numAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Valid order amount is required to initiate Razorpay payment',
      });
    }

    // Optional pre-payment stock availability verification so out-of-stock products fail before charging card
    if (Array.isArray(items) && items.length > 0) {
      for (const item of items) {
        const pid = String(item.productId || item._id || item.id || '');
        const reqQty = Math.max(1, Number(item.quantity) || 1);
        if (!mongoose.Types.ObjectId.isValid(pid)) continue;
        const prod = await Product.findById(pid).select('title stockQuantity stockStatus').lean();
        if (prod && prod.stockQuantity < reqQty) {
          return res.status(409).json({
            success: false,
            code: 'INSUFFICIENT_STOCK',
            message:
              prod.stockQuantity <= 0
                ? `"${prod.title}" is currently Out of Stock.`
                : `Only ${prod.stockQuantity} unit(s) of "${prod.title}" remain in stock.`,
            reason: 'Product inventory changed before checkout. Refresh cart quantities to continue.',
          });
        }
      }
    }

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      return res.status(500).json({
        success: false,
        code: 'PAYMENT_ENV_MISSING',
        message: 'Razorpay credentials are missing in Backend .env.',
        reason: 'Configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Backend/.env.',
      });
    }

    // Amount in paise (1 INR = 100 paise)
    const amountInPaise = Math.round(numAmount * 100);
    const rcpt = receipt || `rcpt_${Date.now()}`;

    const authHeader = 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64');

    const response = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: authHeader,
      },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        amount: amountInPaise,
        currency: currency.toUpperCase(),
        receipt: rcpt,
        notes: {
          platform: 'Rhinco Equipments',
        },
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('Razorpay Order Creation Failed:', data);
      return res.status(response.status).json({
        success: false,
        message: data.error?.description || 'Could not create Razorpay order',
        details: data,
      });
    }

    res.status(200).json({
      success: true,
      order: data,
      keyId,
    });
  } catch (error) {
    console.error('Razorpay Order Creation Failed (Network/Timeout):', error.message);
    return res.status(502).json({
      success: false,
      code: 'RAZORPAY_UNAVAILABLE',
      message: 'Payment gateway could not be reached. Please try again in a moment.',
      reason: error.message || 'Upstream Razorpay API connection error.',
    });
  }
};

// @desc    Verify Razorpay Payment Signature & Place Order in Database
// @route   POST /api/orders/verify-payment
exports.verifyPaymentAndPlaceOrder = async (req, res) => {
  try {
    const {
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
      items,
      deliveryAddress,
      subtotal,
      discount,
      gstAmount,
      igstAmount,
      taxAmount,
      coupon,
      totalAmount,
      user,
    } = req.body;

    const rzpOrderId = razorpayOrderId || req.body.razorpay_order_id;
    const rzpPaymentId = razorpayPaymentId || req.body.razorpay_payment_id;
    const rzpSignature = razorpaySignature || req.body.razorpay_signature;

    if (!rzpOrderId || !rzpPaymentId || !rzpSignature) {
      return res.status(400).json({
        success: false,
        message: 'Missing Razorpay payment verification credentials (orderId, paymentId, or signature)',
      });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Order items are required',
      });
    }

    if (!deliveryAddress || !deliveryAddress.name || !deliveryAddress.phone) {
      return res.status(400).json({
        success: false,
        message: 'Valid delivery address is required',
      });
    }

    // Verify HMAC SHA256 Signature
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keySecret) {
      return res.status(500).json({
        success: false,
        code: 'PAYMENT_ENV_MISSING',
        message: 'Razorpay secret is missing in Backend .env.',
      });
    }
    const hmac = crypto.createHmac('sha256', keySecret);
    hmac.update(`${rzpOrderId}|${rzpPaymentId}`);
    const generatedSignature = hmac.digest('hex');

    if (generatedSignature !== rzpSignature) {
      console.warn('Razorpay Signature Verification Mismatch:', {
        generated: generatedSignature,
        received: rzpSignature,
      });
      if (rzpOrderId) {
        await Order.findOneAndUpdate(
          { razorpayOrderId: rzpOrderId, paymentStatus: { $ne: 'paid' } },
          {
            paymentStatus: 'failed',
            orderStatus: 'Cancelled',
            paymentFailureCode: 'SIGNATURE_MISMATCH',
            paymentFailureReason: 'Razorpay payment signature verification failed.',
          }
        ).catch(() => {});
      }
      return res.status(400).json({
        success: false,
        code: 'SIGNATURE_MISMATCH',
        message: 'Razorpay payment verification failed: Invalid transaction signature.',
        reason: 'The payment gateway signature did not match the server verification hash.',
      });
    }

    const existingPaidOrder = await Order.findOne({
      razorpayOrderId: rzpOrderId,
      paymentStatus: 'paid',
    });

    if (existingPaidOrder) {
      // Idempotent guard: duplicate /verify-payment calls return the existing confirmed order without double-decrementing stock
      return res.status(200).json({
        success: true,
        message: 'Payment already verified and order confirmed!',
        data: existingPaidOrder,
      });
    }

    const snapshot = sanitizeOrderSnapshot({
      items,
      deliveryAddress,
      subtotal,
      discount,
      gstAmount,
      igstAmount,
      taxAmount,
      coupon,
      totalAmount,
      user,
    });

    const generatedOrderId = `RHE-ORD-${Math.floor(100000 + Math.random() * 900000)}`;
    const generatedInvoiceNumber = `INV-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;

    let savedOrder = null;
    try {
      savedOrder = await Order.findOneAndUpdate(
        { razorpayOrderId: rzpOrderId, paymentStatus: { $ne: 'paid' } },
        {
          $set: {
            razorpayOrderId: rzpOrderId,
            razorpayPaymentId: rzpPaymentId,
            razorpaySignature: rzpSignature,
            paymentStatus: 'paid',
            paymentFailureReason: '',
            paymentFailureCode: '',
            paymentMethod: 'Razorpay Online',
            orderStatus: 'Processing',
            items: snapshot.formattedItems,
            deliveryAddress: snapshot.cleanAddress,
            subtotal: snapshot.subtotal,
            discount: snapshot.discount,
            gstAmount: snapshot.gstAmount,
            igstAmount: snapshot.igstAmount,
            taxAmount: snapshot.taxAmount,
            coupon: snapshot.coupon,
            totalAmount: snapshot.totalAmount,
            user: snapshot.user,
            currency: 'INR',
          },
          $setOnInsert: {
            orderId: generatedOrderId,
            invoiceNumber: generatedInvoiceNumber,
            deliveredAt: null,
          },
        },
        { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
      );
    } catch (upsertErr) {
      // Handle race where a concurrent request just inserted the paid order for this razorpayOrderId
      if (upsertErr.code === 11000) {
        const raceWinner = await Order.findOne({ razorpayOrderId: rzpOrderId });
        if (raceWinner && raceWinner.paymentStatus === 'paid') {
          return res.status(200).json({
            success: true,
            message: 'Payment already verified and order confirmed!',
            data: raceWinner,
          });
        }
      }
      throw upsertErr;
    }

    if (savedOrder && !savedOrder.invoiceNumber) {
      savedOrder.invoiceNumber = generatedInvoiceNumber;
      await savedOrder.save();
    }

    // Decrement inventory strictly once after transitioning cleanly to paid
    await decrementStockForPaidItems(snapshot.formattedItems);

    res.status(201).json({
      success: true,
      message: 'Payment verified and order successfully confirmed!',
      data: savedOrder,
    });
  } catch (error) {
    console.error('Error verifying payment and placing order:', error);
    return sendControllerError(res, error, 'Server error processing order placement');
  }
};

// @desc    Record an incomplete (not done) or failed Razorpay checkout attempt
// @route   POST /api/orders/payment-attempt
exports.recordPaymentAttempt = async (req, res) => {
  try {
    const {
      razorpayOrderId = '',
      razorpayPaymentId = '',
      paymentStatus = 'pending',
      failureReason = '',
      failureCode = '',
      items,
      deliveryAddress,
      subtotal,
      discount,
      gstAmount,
      igstAmount,
      taxAmount,
      coupon,
      totalAmount,
      user,
    } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Selected product items are required to log checkout attempt',
      });
    }

    const nextPaymentStatus = paymentStatus === 'failed' ? 'failed' : 'pending';
    const nextOrderStatus = nextPaymentStatus === 'failed' ? 'Cancelled' : 'Pending';
    const snapshot = sanitizeOrderSnapshot({
      items,
      deliveryAddress,
      subtotal,
      discount,
      gstAmount,
      igstAmount,
      taxAmount,
      coupon,
      totalAmount,
      user,
    });

    if (razorpayOrderId) {
      try {
        const alreadyPaid = await Order.findOne({
          razorpayOrderId,
          paymentStatus: 'paid',
        });
        if (alreadyPaid) {
          return res.status(200).json({
            success: true,
            message: 'Order already paid; keeping confirmed record',
            data: alreadyPaid,
          });
        }

        const updated = await Order.findOneAndUpdate(
          { razorpayOrderId, paymentStatus: { $ne: 'paid' } },
          {
            $set: {
              razorpayOrderId,
              razorpayPaymentId: razorpayPaymentId || '',
              paymentStatus: nextPaymentStatus,
              orderStatus: nextOrderStatus,
              paymentFailureReason:
                failureReason ||
                (nextPaymentStatus === 'failed'
                  ? 'Payment failed during checkout'
                  : 'Payment not completed by customer'),
              paymentFailureCode: failureCode || '',
              paymentMethod: 'Razorpay Online',
              items: snapshot.formattedItems,
              deliveryAddress: snapshot.cleanAddress,
              subtotal: snapshot.subtotal,
              discount: snapshot.discount,
              gstAmount: snapshot.gstAmount,
              igstAmount: snapshot.igstAmount,
              taxAmount: snapshot.taxAmount,
              coupon: snapshot.coupon,
              totalAmount: snapshot.totalAmount,
              user: snapshot.user,
              currency: 'INR',
            },
            $setOnInsert: {
              orderId: `RHE-ORD-${Math.floor(100000 + Math.random() * 900000)}`,
            },
          },
          { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
        );
        return res.status(200).json({ success: true, data: updated });
      } catch (upsertErr) {
        if (upsertErr.code === 11000) {
          const existing = await Order.findOne({ razorpayOrderId });
          if (existing) {
            return res.status(200).json({ success: true, data: existing });
          }
        }
        throw upsertErr;
      }
    }

    const orderId = `RHE-ORD-${Math.floor(100000 + Math.random() * 900000)}`;
    const attemptOrder = await Order.create({
      orderId,
      razorpayOrderId,
      razorpayPaymentId,
      paymentStatus: nextPaymentStatus,
      paymentFailureReason:
        failureReason ||
        (nextPaymentStatus === 'failed'
          ? 'Payment failed during checkout'
          : 'Payment not completed by customer'),
      paymentFailureCode: failureCode || '',
      paymentMethod: 'Razorpay Online',
      orderStatus: nextOrderStatus,
      items: snapshot.formattedItems,
      deliveryAddress: snapshot.cleanAddress,
      subtotal: snapshot.subtotal,
      discount: snapshot.discount,
      gstAmount: snapshot.gstAmount,
      igstAmount: snapshot.igstAmount,
      taxAmount: snapshot.taxAmount,
      coupon: snapshot.coupon,
      totalAmount: snapshot.totalAmount,
      user: snapshot.user,
      currency: 'INR',
    });

    res.status(201).json({
      success: true,
      message: 'Checkout payment attempt recorded',
      data: attemptOrder,
    });
  } catch (error) {
    console.error('Error recording payment attempt:', error);
    return sendControllerError(res, error, 'Could not record checkout attempt');
  }
};

// @desc    Create direct order (COD / Standard Checkout)
// @route   POST /api/orders
exports.createDirectOrder = async (req, res) => {
  try {
    const {
      items,
      deliveryAddress,
      subtotal,
      discount = 0,
      coupon = null,
      totalAmount,
      user,
      paymentMethod = 'Cash On Delivery',
    } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Order items are required',
      });
    }

    if (!deliveryAddress || !deliveryAddress.name || !deliveryAddress.phone) {
      return res.status(400).json({
        success: false,
        message: 'Valid delivery address with name and phone is required',
      });
    }

    const formattedItems = items.map((item) => ({
      productId: item.productId || item._id || item.id || `PRD-${Date.now()}`,
      title: item.title || item.name || 'Agri Equipment',
      price: Number(item.price) || 0,
      quantity: Number(item.quantity) || 1,
      image: item.image || (item.images && item.images[0]) || '',
      category: item.category || 'General Equipment',
    }));

    const cleanAddress = {
      name: String(deliveryAddress.name || '').trim(),
      phone: String(deliveryAddress.phone || '').trim(),
      village: String(deliveryAddress.village || '').trim(),
      district: String(deliveryAddress.district || '').trim(),
      state: String(deliveryAddress.state || '').trim(),
      pincode: String(deliveryAddress.pincode || '').trim(),
      type: deliveryAddress.type || 'Farm Delivery',
    };

    const calculatedSubtotal =
      Number(subtotal) ||
      formattedItems.reduce((acc, curr) => acc + curr.price * curr.quantity, 0);

    const calculatedTotal = Number(totalAmount) || Math.max(0, calculatedSubtotal - (Number(discount) || 0));

    const orderId = `ORD-RH-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;

    const isPaid = paymentMethod && !paymentMethod.toLowerCase().includes('cash') && paymentMethod.toLowerCase() !== 'cod';

    const newOrder = await Order.create({
      orderId,
      items: formattedItems,
      deliveryAddress: cleanAddress,
      subtotal: calculatedSubtotal,
      discount: Number(discount) || 0,
      coupon: coupon || null,
      totalAmount: calculatedTotal,
      currency: 'INR',
      paymentMethod: paymentMethod || 'Cash On Delivery',
      paymentStatus: isPaid ? 'paid' : 'pending',
      orderStatus: 'Order Placed',
      user: {
        userId: user?.id || user?._id || user?.userId || 'guest',
        name: user?.name || cleanAddress.name || 'Valued Farmer',
        email: user?.email || '',
        phone: user?.phone || cleanAddress.phone || '',
      },
    });

    res.status(201).json({
      success: true,
      message: 'Order created successfully',
      data: newOrder,
    });
  } catch (error) {
    console.error('Error creating direct order:', error);
    return sendControllerError(res, error, 'Server error processing order placement');
  }
};

// @desc    Get all orders (filterable by paymentStatus, customer scope, search)
// @route   GET /api/orders
exports.getAllOrders = async (req, res) => {
  try {
    const {
      status,
      paymentStatus,
      search,
      userId,
      email,
      userEmail,
      phone,
      limit = 100,
    } = req.query;

    const andClauses = [];

    if (paymentStatus && paymentStatus !== 'All' && paymentStatus !== 'ALL') {
      const statuses = String(paymentStatus)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      andClauses.push(
        statuses.length > 1
          ? { paymentStatus: { $in: statuses } }
          : { paymentStatus: statuses[0] }
      );
    }

    if (status && status !== 'All' && status !== 'ALL') {
      andClauses.push({ orderStatus: status });
    }

    // Isolate customer filters inside their own $or so search never overwrites them
    const customerOr = [];
    if (userId) {
      customerOr.push({ 'user.userId': String(userId).trim() });
    }
    const resolvedEmail = String(email || userEmail || '').trim();
    if (resolvedEmail) {
      customerOr.push({
        'user.email': { $regex: new RegExp(`^${escapeRegex(resolvedEmail)}$`, 'i') },
      });
    }
    if (phone) {
      const cleanPhone = String(phone).trim();
      customerOr.push({ 'user.phone': cleanPhone }, { 'deliveryAddress.phone': cleanPhone });
    }
    if (customerOr.length > 0) {
      andClauses.push({ $or: customerOr });
    }

    if (search && search.trim()) {
      const s = search.trim();
      andClauses.push({
        $or: [
          { orderId: { $regex: s, $options: 'i' } },
          { invoiceNumber: { $regex: s, $options: 'i' } },
          { razorpayPaymentId: { $regex: s, $options: 'i' } },
          { 'user.name': { $regex: s, $options: 'i' } },
          { 'user.email': { $regex: s, $options: 'i' } },
          { 'user.phone': { $regex: s, $options: 'i' } },
          { 'deliveryAddress.name': { $regex: s, $options: 'i' } },
          { 'deliveryAddress.district': { $regex: s, $options: 'i' } },
        ],
      });
    }

    const dateFilter = buildCreatedAtFilter(req.query);
    if (dateFilter) {
      andClauses.push(dateFilter);
    }

    const query = andClauses.length > 0 ? { $and: andClauses } : {};
    const safeLimit = Math.min(200, Math.max(1, Number(limit) || 100));

    const [orders, summaryRows] = await Promise.all([
      Order.find(query).sort({ createdAt: -1 }).limit(safeLimit),
      Order.aggregate([
        { $match: query },
        {
          $group: {
            _id: null,
            totalOrders: { $sum: 1 },
            paidOrders: {
              $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, 1, 0] },
            },
            failedOrders: {
              $sum: { $cond: [{ $eq: ['$paymentStatus', 'failed'] }, 1, 0] },
            },
            pendingOrders: {
              $sum: { $cond: [{ $eq: ['$paymentStatus', 'pending'] }, 1, 0] },
            },
            paidRevenue: {
              $sum: {
                $cond: [
                  { $eq: ['$paymentStatus', 'paid'] },
                  { $ifNull: ['$totalAmount', 0] },
                  0,
                ],
              },
            },
            gstAmount: {
              $sum: {
                $cond: [
                  { $eq: ['$paymentStatus', 'paid'] },
                  { $ifNull: ['$gstAmount', 0] },
                  0,
                ],
              },
            },
            igstAmount: {
              $sum: {
                $cond: [
                  { $eq: ['$paymentStatus', 'paid'] },
                  { $ifNull: ['$igstAmount', 0] },
                  0,
                ],
              },
            },
          },
        },
      ]),
    ]);

    const summary = summaryRows[0] || {
      totalOrders: 0,
      paidOrders: 0,
      failedOrders: 0,
      pendingOrders: 0,
      paidRevenue: 0,
      gstAmount: 0,
      igstAmount: 0,
    };
    delete summary._id;

    res.status(200).json({
      success: true,
      count: orders.length,
      totalCount: summary.totalOrders,
      summary,
      data: orders,
    });
  } catch (error) {
    console.error('Error fetching orders:', error);
    return sendControllerError(res, error, 'Could not fetch orders');
  }
};

// @desc    Get single order by ID or orderId
// @route   GET /api/orders/:id
exports.getOrderById = async (req, res) => {
  try {
    const order = await findOrderByParam(req.params.id);

    if (!order) {
      return res.status(404).json({
        success: false,
        code: 'ORDER_NOT_FOUND',
        message: 'Order not found',
        reason: `No order exists matching reference "${req.params.id}".`,
      });
    }

    res.status(200).json({
      success: true,
      data: order,
    });
  } catch (error) {
    console.error('Error fetching order by ID:', error);
    return sendControllerError(res, error, 'Could not fetch order details');
  }
};

// @desc    Update Order Status (Admin)
// @route   PUT /api/orders/:id/status
exports.updateOrderStatus = async (req, res) => {
  try {
    const {
      status,
      currentCourierHub,
      expectedDeliveryDate,
      trackingId,
      courierPartner,
      deliveryAgentNumber,
      agentNo,
      currentHub,
      dateOfDelivery,
    } = req.body;

    const validStatuses = [
      'Confirmed',
      'Processing',
      'Dispatched',
      'Shipped',
      'Out for Delivery',
      'Delivered',
      'Cancelled',
    ];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Must be one of: ${validStatuses.join(', ')}`,
      });
    }

    const order = await findOrderByParam(req.params.id);

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const updateFields = { orderStatus: status };

    // Shipped tracking fields
    if (currentCourierHub !== undefined) updateFields.currentCourierHub = String(currentCourierHub).trim();
    if (expectedDeliveryDate !== undefined) updateFields.expectedDeliveryDate = String(expectedDeliveryDate).trim();
    if (trackingId !== undefined) {
      updateFields.trackingId = String(trackingId).trim();
    } else if (status === 'Shipped' && !order.trackingId) {
      updateFields.trackingId = `RHN-EXP-${Date.now().toString().slice(-6)}`;
    }
    if (courierPartner !== undefined) updateFields.courierPartner = String(courierPartner).trim();

    // Out for Delivery tracking fields
    const agentPhone = deliveryAgentNumber || agentNo;
    if (agentPhone !== undefined) updateFields.deliveryAgentNumber = String(agentPhone).trim();
    const resolvedHub = currentHub || currentCourierHub;
    if (resolvedHub !== undefined) {
      updateFields.currentHub = String(resolvedHub).trim();
      if (!updateFields.currentCourierHub) updateFields.currentCourierHub = String(resolvedHub).trim();
    }
    const resolvedDate = dateOfDelivery || expectedDeliveryDate;
    if (resolvedDate !== undefined) {
      updateFields.dateOfDelivery = String(resolvedDate).trim();
    }

    // Delivered
    if (status === 'Delivered') {
      updateFields.deliveredAt = new Date();
      if (!order.invoiceNumber) {
        updateFields.invoiceNumber = `INV-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;
      }
    }

    const updatedOrder = await Order.findByIdAndUpdate(order._id, updateFields, { new: true });

    res.status(200).json({
      success: true,
      message: `Order status updated to ${status}`,
      data: updatedOrder,
    });
  } catch (error) {
    console.error('Error updating order status:', error);
    return sendControllerError(res, error, 'Could not update order status');
  }
};
