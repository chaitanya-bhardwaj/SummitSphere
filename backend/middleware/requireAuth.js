const jwt = require('jsonwebtoken');
const User = require('../models/User');

const requireAuth = async (req, res, next) => {
  const { authorization } = req.headers;

  if (!authorization || !authorization.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authorization token required' });
  }

  const token = authorization.slice(7).trim();
  if (!token) {
    return res.status(401).json({ error: 'Authorization token required' });
  }

  try {
    const { _id } = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(_id).select('_id name email role profilePicture');

    if (!user) {
      return res.status(401).json({ error: 'Request is not authorized' });
    }

    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ error: 'Request is not authorized' });
  }
};

const requireAdmin = (req, res, next) => {
  if (req.user && req.user.role === 'admin') {
    return next();
  }
  return res.status(403).json({ error: 'Access Denied: Admins only' });
};

requireAuth.optional = async (req, _res, next) => {
  const { authorization } = req.headers;
  if (!authorization || !authorization.startsWith('Bearer ')) return next();
  const token = authorization.slice(7).trim();
  if (!token) return next();
  try {
    const { _id } = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(_id).select('_id name email role profilePicture');
    if (user) req.user = user;
  } catch {
    // Ignore expired or invalid tokens on optional-auth public routes
  }
  return next();
};
requireAuth.visible = user => user?.role === 'admin' ? {} : user
  ? { $or: [{ isModerated: true }, { user_id: user._id }] }
  : { isModerated: true };
requireAuth.requireAdmin = requireAdmin;
module.exports = requireAuth;
