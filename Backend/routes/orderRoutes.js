const express = require('express');
const router = express.Router();
const {
  createRazorpayOrder,
  verifyPaymentAndPlaceOrder,
  recordPaymentAttempt,
  createDirectOrder,
  getAllOrders,
  getOrderById,
  updateOrderStatus,
} = require('../controllers/orderController');

// Direct order creation (COD or standard API placement)
router.post('/', createDirectOrder);

// Razorpay order creation
router.post('/razorpay-order', createRazorpayOrder);
router.post('/razorpay', createRazorpayOrder);

// Record failed or incomplete payment attempts (for Admin Users visibility)
router.post('/payment-attempt', recordPaymentAttempt);

// Razorpay payment verification and DB order placement
router.post('/verify-payment', verifyPaymentAndPlaceOrder);
router.post('/verify', verifyPaymentAndPlaceOrder);

// Admin get all successful orders
router.get('/', getAllOrders);

// Get single order
router.get('/:id', getOrderById);

// Admin update status
router.put('/:id/status', updateOrderStatus);
router.put('/:id', updateOrderStatus);

module.exports = router;
