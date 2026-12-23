const express = require('express');
const Trek = require('../models/Trek');
const requireAuth = require('../middleware/requireAuth');
const { isValidObjectId } = require('../middleware/validate');

const router = express.Router();
const { requireAdmin } = requireAuth;

router.use(requireAuth, requireAdmin);

router.get('/treks/queue', async (req, res) => {
  try {
    const queue = await Trek.find({
      user_id: { $ne: req.user._id },
      isModerated: false,
    })
      .populate('user_id', 'name email')
      .sort({ createdAt: -1 });

    return res.status(200).json(queue);
  } catch {
    return res.status(500).json({ error: 'Failed to fetch moderation queue.' });
  }
});

router.patch('/treks/:id/clear', async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    return res.status(404).json({ error: 'Trek not found.' });
  }

  try {
    const trek = await Trek.findByIdAndUpdate(
      req.params.id,
      { isModerated: true },
      { returnDocument: 'after' }
    );
    if (!trek) return res.status(404).json({ error: 'Trek not found.' });
    return res.status(200).json({ message: 'Trek approved and cleared from queue.', trek });
  } catch {
    return res.status(400).json({ error: 'Failed to approve trek.' });
  }
});

router.delete('/treks/:id', async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    return res.status(404).json({ error: 'Trek not found.' });
  }

  try {
    const trek = await Trek.findByIdAndDelete(req.params.id);
    if (!trek) return res.status(404).json({ error: 'Trek not found.' });
    const mongoose = require('mongoose');
    await Promise.all([
      mongoose.models.Review?.deleteMany({ trekId: trek._id }),
      mongoose.models.Bookmark?.deleteMany({ trekId: trek._id }),
      mongoose.models.Trip?.deleteMany({ trekId: trek._id }),
    ]);
    return res.status(200).json({ message: 'Trek deleted.' });
  } catch {
    return res.status(400).json({ error: 'Failed to delete trek.' });
  }
});

module.exports = router;
