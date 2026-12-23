const express = require('express');
const { googleLogin, loginUser, signupUser, getUserProfile, updateAvatar, forgotPassword, resetPassword } = require('../controllers/userController');
const requireAuth = require('../middleware/requireAuth');
const upload = require('../middleware/upload');

const router = express.Router();

router.get('/google/config', (_req, res) => res.json({ clientId: process.env.GOOGLE_CLIENT_ID || null }));
router.post('/google', googleLogin);
router.post('/login', loginUser);
router.post('/logout', (_req, res) => res.json({ ok: true }));
router.post('/signup', signupUser);
router.get('/profile', requireAuth, getUserProfile);

router.put('/update-avatar', requireAuth, upload.single('image'), updateAvatar);
router.patch('/update-avatar', requireAuth, upload.single('image'), updateAvatar);

router.post('/forgot-password', forgotPassword);
router.post('/reset-password/:token', resetPassword);

module.exports = router;
