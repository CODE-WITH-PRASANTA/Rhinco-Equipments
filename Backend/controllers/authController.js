const crypto = require('crypto');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const Order = require('../models/Order');
const { sendControllerError } = require('../middleware/errorHandler');

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;

const googleClient = new OAuth2Client(GOOGLE_CLIENT_ID);

const hashPassword = (password) => {
  return crypto.createHash('sha256').update(password + 'rhinco_secret_salt').digest('hex');
};

const formatUserResponse = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone || '',
  role: user.role || 'user',
  avatar: user.avatar || '',
  authProvider: user.authProvider || 'email',
  status: user.status || 'Active',
  googleId: user.googleId || '',
  createdAt: user.createdAt,
  lastLogin: user.lastLogin,
});

// @desc    Register a new user
// @route   POST /api/auth/register
exports.register = async (req, res) => {
  try {
    const { name, email, phone, password, role } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Please enter your full name' });
    }
    if (!email || !email.trim()) {
      return res.status(400).json({ success: false, message: 'Please enter your email address' });
    }
    if (!password || password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_EMAIL',
        message: 'Please enter a valid email address',
      });
    }
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({
        success: false,
        code: 'DUPLICATE_ENTRY',
        message: 'An account with this email already exists',
        reason: 'Use Sign In instead, or register with a different email address.',
      });
    }

    const hashedPassword = hashPassword(password);
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      phone: (phone || '').trim(),
      password: hashedPassword,
      role: role || 'user',
      authProvider: 'email',
      status: 'Active',
      lastLogin: new Date(),
    });

    res.status(201).json({
      success: true,
      message: 'Account created successfully',
      user: formatUserResponse(user),
      token: Buffer.from(`${user._id}:${Date.now()}`).toString('base64'),
    });
  } catch (error) {
    console.error('Error in register:', error);
    return sendControllerError(res, error, 'Server error creating account');
  }
};

// @desc    Login user
// @route   POST /api/auth/login
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !email.trim()) {
      return res.status(400).json({ success: false, message: 'Please enter your email' });
    }
    if (!password) {
      return res.status(400).json({ success: false, message: 'Please enter your password' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    if (user.status === 'Blocked') {
      return res.status(403).json({ success: false, message: 'Your account has been deactivated. Please contact support.' });
    }

    // If account was created via Google and has no password set
    if (!user.password && user.authProvider === 'google') {
      return res.status(400).json({
        success: false,
        message: 'This account was created with Google. Please use "Continue with Google" to sign in.',
      });
    }

    const hashedPassword = hashPassword(password);
    if (user.password !== hashedPassword) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    user.lastLogin = new Date();
    await user.save();

    res.json({
      success: true,
      message: 'Logged in successfully',
      user: formatUserResponse(user),
      token: Buffer.from(`${user._id}:${Date.now()}`).toString('base64'),
    });
  } catch (error) {
    console.error('Error in login:', error);
    return sendControllerError(res, error, 'Server error logging in');
  }
};

// @desc    Verify admin credentials server-side (never exposes password)
// @route   POST /api/auth/admin-login
exports.adminLogin = async (req, res) => {
  try {
    const cleanId = String(req.body?.identifier || req.body?.email || req.body?.username || '')
      .trim()
      .toLowerCase();
    const rawPassword = String(req.body?.password || '');

    if (!cleanId || !rawPassword) {
      return res.status(400).json({
        success: false,
        message: 'Please enter both username/email and password.',
      });
    }

    const envUsername = process.env.ADMIN_USERNAME;
    const envEmail = process.env.ADMIN_EMAIL;
    const envPassword = process.env.ADMIN_PASSWORD;
    const envRole = process.env.ADMIN_ROLE || 'Super Admin';

    if (envUsername && envEmail && envPassword) {
      const validEnvIds = [envUsername, envEmail]
        .filter(Boolean)
        .map((v) => String(v).trim().toLowerCase());

      const inputDigest = crypto.createHash('sha256').update(rawPassword).digest();
      const envDigest = crypto.createHash('sha256').update(String(envPassword)).digest();
      const passwordMatches = crypto.timingSafeEqual(inputDigest, envDigest);

      if (validEnvIds.includes(cleanId) && passwordMatches) {
        return res.json({
          success: true,
          message: 'Admin authenticated successfully',
          admin: {
            username: envUsername,
            email: envEmail,
            role: envRole,
          },
        });
      }
    }

    if (cleanId.includes('@')) {
      const adminUser = await User.findOne({ email: cleanId, role: 'admin' });
      if (adminUser && adminUser.status !== 'Blocked' && adminUser.password === hashPassword(rawPassword)) {
        adminUser.lastLogin = new Date();
        await adminUser.save();
        return res.json({
          success: true,
          message: 'Admin authenticated successfully',
          admin: formatUserResponse(adminUser),
        });
      }
    }

    if (!envUsername || !envEmail || !envPassword) {
      return res.status(500).json({
        success: false,
        code: 'ADMIN_ENV_MISSING',
        message: 'Admin credentials are not configured in Backend .env.',
      });
    }

    return res.status(401).json({
      success: false,
      code: 'INVALID_ADMIN_CREDENTIALS',
      message: 'Incorrect username/email or password.',
    });
  } catch (error) {
    console.error('Error in adminLogin:', error);
    return sendControllerError(res, error, 'Server error during admin authentication');
  }
};

// @desc    Google OAuth Sign-In & User Creation
// @route   POST /api/auth/google
exports.googleAuth = async (req, res) => {
  try {
    const { credential, accessToken } = req.body;
    let googleData = null;

    // 1. Verify Google Credential (ID token) if provided
    if (credential) {
      try {
        const ticket = await googleClient.verifyIdToken({
          idToken: credential,
          audience: GOOGLE_CLIENT_ID,
        });
        const payload = ticket.getPayload();
        if (payload && payload.email) {
          googleData = {
            googleId: payload.sub,
            email: payload.email,
            name: payload.name || `${payload.given_name || ''} ${payload.family_name || ''}`.trim(),
            picture: payload.picture || '',
            emailVerified: payload.email_verified,
          };
        }
      } catch (verifyErr) {
        console.warn('Google verifyIdToken issue, trying tokeninfo endpoint:', verifyErr.message);
        try {
          const resp = await fetch(
            `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`,
            { signal: AbortSignal.timeout(6000) }
          );
          if (resp.ok) {
            const data = await resp.json();
            if (data && data.email && (!data.aud || data.aud === GOOGLE_CLIENT_ID)) {
              googleData = {
                googleId: data.sub,
                email: data.email,
                name: data.name || '',
                picture: data.picture || '',
                emailVerified: data.email_verified === 'true' || data.email_verified === true,
              };
            }
          }
        } catch (fetchErr) {
          console.error('Tokeninfo fetch error:', fetchErr.message);
        }
      }
    }

    // 2. Verify OAuth accessToken directly with Google's userinfo endpoint (never trust unverified client userInfo)
    if (!googleData && accessToken) {
      try {
        const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: AbortSignal.timeout(6000),
        });
        if (userInfoRes.ok) {
          const data = await userInfoRes.json();
          if (data && data.email) {
            googleData = {
              googleId: data.sub || '',
              email: data.email,
              name: data.name || 'Google User',
              picture: data.picture || '',
              emailVerified: Boolean(data.email_verified ?? true),
            };
          }
        }
      } catch (oauthErr) {
        console.error('Google OAuth accessToken verification error:', oauthErr.message);
      }
    }

    if (!googleData || !googleData.email) {
      return res.status(401).json({
        success: false,
        code: 'UNVERIFIED_GOOGLE_AUTH',
        message: 'Could not verify Google account credentials. Please try again.',
        reason: 'Missing or invalid Google ID token / OAuth access token.',
      });
    }

    const normalizedEmail = googleData.email.trim().toLowerCase();
    let user = await User.findOne({ email: normalizedEmail });

    if (user) {
      // Check if user is blocked
      if (user.status === 'Blocked') {
        return res.status(403).json({
          success: false,
          message: 'Your account has been deactivated. Please contact support.',
        });
      }

      // Update existing user with Google info & lastLogin
      user.lastLogin = new Date();
      if (!user.googleId && googleData.googleId) user.googleId = googleData.googleId;
      if (!user.avatar && googleData.picture) user.avatar = googleData.picture;
      await user.save();
    } else {
      // Create new user in database from Google account
      user = await User.create({
        name: googleData.name || 'Google Customer',
        email: normalizedEmail,
        phone: req.body.phone || '',
        authProvider: 'google',
        googleId: googleData.googleId || '',
        avatar: googleData.picture || '',
        role: 'user',
        status: 'Active',
        lastLogin: new Date(),
      });
    }

    res.status(200).json({
      success: true,
      message: 'Signed in successfully with Google',
      user: formatUserResponse(user),
      token: Buffer.from(`${user._id}:${Date.now()}`).toString('base64'),
    });
  } catch (error) {
    console.error('Google Auth Error:', error);
    return sendControllerError(res, error, 'Error authenticating with Google.');
  }
};

// @desc    Get all registered users (for Admin Panel)
// @route   GET /api/auth/users
exports.getUsers = async (req, res) => {
  try {
    const { search, role, status, authProvider } = req.query;
    let query = {};

    if (search && search.trim()) {
      const s = search.trim();
      query.$or = [
        { name: { $regex: s, $options: 'i' } },
        { email: { $regex: s, $options: 'i' } },
        { phone: { $regex: s, $options: 'i' } },
      ];
    }

    if (role && role !== 'All' && role !== 'All Roles') {
      query.role = role;
    }

    if (status && status !== 'All' && status !== 'All Status') {
      query.status = status;
    }

    if (authProvider && authProvider !== 'All' && authProvider !== 'All Providers') {
      query.authProvider = authProvider;
    }

    const users = await User.find(query).select('-password').sort({ createdAt: -1 }).lean();

    // Fetch all unpaid (failed or payment not completed) orders to link per customer
    const unpaidOrders = await Order.find({
      paymentStatus: { $in: ['failed', 'pending'] },
    })
      .sort({ updatedAt: -1 })
      .lean();

    const ordersByUserId = new Map();
    const ordersByEmail = new Map();
    const ordersByPhone = new Map();

    const normalizePhone = (val = '') => String(val).replace(/\D/g, '').slice(-10);

    unpaidOrders.forEach((ord) => {
      const uid = String(ord.user?.userId || '').trim();
      const mail = String(ord.user?.email || '').trim().toLowerCase();
      const ph = normalizePhone(ord.user?.phone || ord.deliveryAddress?.phone || '');

      if (uid) {
        if (!ordersByUserId.has(uid)) ordersByUserId.set(uid, []);
        ordersByUserId.get(uid).push(ord);
      }
      if (mail) {
        if (!ordersByEmail.has(mail)) ordersByEmail.set(mail, []);
        ordersByEmail.get(mail).push(ord);
      }
      if (ph && ph.length >= 8) {
        if (!ordersByPhone.has(ph)) ordersByPhone.set(ph, []);
        ordersByPhone.get(ph).push(ord);
      }
    });

    const enrichedUsers = users.map((u) => {
      const seenOrderIds = new Set();
      const matched = [];
      const addMatched = (list) => {
        if (!list) return;
        list.forEach((ord) => {
          const key = String(ord._id);
          if (!seenOrderIds.has(key)) {
            seenOrderIds.add(key);
            matched.push(ord);
          }
        });
      };

      addMatched(ordersByUserId.get(String(u._id)));
      addMatched(ordersByEmail.get(String(u.email || '').trim().toLowerCase()));
      const userPhone = normalizePhone(u.phone);
      if (userPhone.length >= 8) {
        addMatched(ordersByPhone.get(userPhone));
      }

      matched.sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));

      const failedPaymentCount = matched.filter((o) => o.paymentStatus === 'failed').length;
      const pendingPaymentCount = matched.filter((o) => o.paymentStatus === 'pending').length;
      const unpaidTotalAmount = matched.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);

      return {
        ...u,
        unpaidOrders: matched,
        failedPaymentCount,
        pendingPaymentCount,
        unpaidTotalAmount,
      };
    });

    res.json({
      success: true,
      count: enrichedUsers.length,
      data: enrichedUsers,
    });
  } catch (error) {
    console.error('Error fetching users:', error);
    return sendControllerError(res, error, 'Could not fetch users');
  }
};

// @desc    Update user status, role, or info (for Admin Panel)
// @route   PUT /api/auth/users/:id
exports.updateUser = async (req, res) => {
  try {
    const { name, phone, role, status } = req.body;
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (name !== undefined) user.name = name.trim();
    if (phone !== undefined) user.phone = phone.trim();
    if (role !== undefined) user.role = role;
    if (status !== undefined) user.status = status;

    const updated = await user.save();

    res.json({
      success: true,
      message: 'User updated successfully',
      data: formatUserResponse(updated),
    });
  } catch (error) {
    console.error('Error updating user:', error);
    return sendControllerError(res, error, 'Could not update user');
  }
};

// @desc    Delete user (for Admin Panel)
// @route   DELETE /api/auth/users/:id
exports.deleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    await User.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: 'User deleted successfully from database',
    });
  } catch (error) {
    console.error('Error deleting user:', error);
    return sendControllerError(res, error, 'Could not delete user');
  }
};
