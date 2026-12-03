const express = require('express');
const router = express.Router();
const {
  getUserCartState,
  syncUserCartState,
} = require('../controllers/cartController');

router.get('/', getUserCartState);
router.put('/', syncUserCartState);

module.exports = router;
