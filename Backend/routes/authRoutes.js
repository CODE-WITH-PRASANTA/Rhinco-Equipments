const express = require('express');
const router = express.Router();
const {
  register,
  login,
  adminLogin,
  googleAuth,
  getUsers,
  updateUser,
  deleteUser,
} = require('../controllers/authController');

router.post('/register', register);
router.post('/login', login);
router.post('/admin-login', adminLogin);
router.post('/google', googleAuth);

// Admin user management routes
router.get('/users', getUsers);
router.put('/users/:id', updateUser);
router.delete('/users/:id', deleteUser);

module.exports = router;
