const User = require('../models/User');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const { z } = require('zod');
const { sendWelcomeEmail, sendResetEmail } = require('../utils/emailService');
const { uploadImageToCloudinary } = require('../middleware/upload');
const { formatZodError } = require('../middleware/validate');

const createToken = (_id) => {
  return jwt.sign({ _id }, process.env.JWT_SECRET, { expiresIn: '3d' });
};

const serializeAuthUser = (user, token) => ({
  id: user._id.toString(),
  _id: user._id.toString(),
  name: user.name,
  email: user.email,
  role: user.role,
  profilePicture: user.profilePicture,
  ...(token ? { token } : {}),
});

const handleErrors = (err) => {
  const errors = { name: '', email: '', password: '' };

  if (err.message === 'All fields must be filled') {
    errors.name = 'Name is required';
    errors.email = 'Email is required';
    errors.password = 'Password is required';
    return errors;
  }

  if (err.message === 'Email already in use') {
    errors.email = 'That email is already registered';
    return errors;
  }

  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0];
    if (field === 'email') errors.email = 'That email is already registered';
    return errors;
  }

  if (err.message === 'Incorrect email') {
    errors.email = 'That email is not registered';
    return errors;
  }

  if (err.message === 'Incorrect password') {
    errors.password = 'That password is incorrect';
    return errors;
  }

  if (err.name === 'ValidationError' && err.errors) {
    Object.values(err.errors).forEach(({ properties }) => {
      if (properties?.path && properties.path in errors) {
        errors[properties.path] = properties.message;
      }
    });
    return errors;
  }

  return errors;
};

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

const signupSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters long').max(80),
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters long').max(128),
});

const loginUser = async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: formatZodError(parsed.error) });
  }

  const email = parsed.data.email.toLowerCase();
  const { password } = parsed.data;

  try {
    const user = await User.findOne({ email });
    if (!user) throw new Error('Incorrect email');

    const match = user.password && await bcrypt.compare(password, user.password);
    if (!match) throw new Error('Incorrect password');

    const token = createToken(user._id);
    return res.status(200).json(serializeAuthUser(user, token));
  } catch (error) {
    const errors = handleErrors(error);
    return res.status(400).json({ errors, error: Object.values(errors).find(Boolean) || 'Login failed' });
  }
};

const signupUser = async (req, res) => {
  const parsed = signupSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: formatZodError(parsed.error) });
  }

  const { name, email, password } = parsed.data;

  try {
    const user = await User.signup(name, email, password);
    const token = createToken(user._id);

    sendWelcomeEmail(user.email, user.name).catch((emailErr) => {
      console.error('Email dispatch failed:', emailErr.message);
    });

    return res.status(200).json(serializeAuthUser(user, token));
  } catch (error) {
    const errors = handleErrors(error);
    return res.status(400).json({ errors, error: Object.values(errors).find(Boolean) || 'Signup failed' });
  }
};

const getUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    return res.status(200).json(serializeAuthUser(user));
  } catch {
    return res.status(500).json({ error: 'Could not retrieve profile' });
  }
};

const updateAvatar = async (req, res) => {
  try {
    const updates = {};

    if (typeof req.body?.name === 'string') {
      const cleanName = req.body.name.trim();
      if (cleanName.length < 2 || cleanName.length > 80) {
        return res.status(400).json({ error: 'Name must be between 2 and 80 characters' });
      }
      updates.name = cleanName;
    }

    if (req.file) {
      updates.profilePicture = await uploadImageToCloudinary(req.file, 'trekking-guide');
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'Please provide a new name or image to update' });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      updates,
      { returnDocument: 'after', runValidators: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    return res.status(200).json(serializeAuthUser(user));
  } catch (error) {
    console.error('Profile update failed:', error.message);
    return res.status(500).json({ error: 'Profile update failed' });
  }
};

const forgotPassword = async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!email) {
    return res.status(400).json({ error: 'Please enter your email address' });
  }

  const genericMessage = 'If an account with that email exists, a password reset link has been sent.';
  let user;
  try {
    user = await User.findOne({ email });
    if (!user || !user.password) {
      return res.status(200).json({ message: genericMessage });
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    user.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
    user.resetPasswordExpires = Date.now() + 3600000; // 1 hour

    await user.save();

    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const resetUrl = `${frontendUrl.replace(/\/$/, '')}/reset-password/${resetToken}`;
    await sendResetEmail(user.email, user.name, resetUrl);

    return res.status(200).json({ message: genericMessage });
  } catch (error) {
    if (user) {
      user.resetPasswordToken = undefined;
      user.resetPasswordExpires = undefined;
      await user.save().catch(() => {});
    }
    console.error('Forgot password error:', error.message);
    return res.status(500).json({ error: 'An error occurred while processing your request' });
  }
};

const resetPassword = async (req, res) => {
  const { token } = req.params;
  const { password } = req.body || {};

  if (typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters long' });
  }

  try {
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({ error: 'Reset link is invalid or expired. Please request a new one.' });
    }

    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;

    await user.save();

    return res.status(200).json({ message: 'Password updated. You can now sign in with your new password.' });
  } catch (error) {
    console.error('Reset password error:', error.message);
    return res.status(500).json({ error: 'Password update failed. Please try again.' });
  }
};

const { OAuth2Client } = require('google-auth-library');
const google = new OAuth2Client();

async function googleLogin(req, res) {
  const audience = process.env.GOOGLE_CLIENT_ID;
  if (!audience) return res.status(503).json({ error: 'Google sign-in is disabled.' });
  const idToken = req.body?.credential;
  if (!req.is('application/json') || typeof idToken !== 'string' || !idToken || idToken.length > 8192) {
    return res.status(400).json({ error: 'Google credential required.' });
  }
  let claims;
  try {
    const ticket = await google.verifyIdToken({ idToken, audience });
    claims = ticket.getPayload();
  } catch {
    return res.status(401).json({ error: 'Could not verify Google sign-in.' });
  }
  if (!claims?.sub || claims.email_verified !== true || !claims.email) {
    return res.status(401).json({ error: 'A verified Google email is required.' });
  }
  // Bind to Google's stable subject. An email match alone never links a local account.
  let user = await User.findOne({ googleId: claims.sub });
  if (!user) {
    const email = claims.email.trim().toLowerCase();
    const name = claims.name?.trim() || '';
    try {
      user = await User.create({
        googleId: claims.sub, email,
        name: name.length >= 2 ? name.slice(0, 80) : 'Explorer',
        profilePicture: claims.picture?.startsWith('https://lh3.googleusercontent.com/') ? claims.picture : undefined,
      });
    } catch (error) {
      if (error.code !== 11000) throw error;
      return res.status(409).json({ error: 'This email already has an account. Use your original sign-in method.' });
    }
  }
  return res.json(serializeAuthUser(user, createToken(user._id)));
}

module.exports = {
  googleLogin,
  signupUser,
  loginUser,
  getUserProfile,
  updateAvatar,
  forgotPassword,
  resetPassword,
};
