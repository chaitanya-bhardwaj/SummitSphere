const express = require('express');
const Bookmark = require('../models/Bookmark');
const Trek = require('../models/Trek');
const requireAuth = require('../middleware/requireAuth');
const { isValidObjectId } = require('../middleware/validate');

const router = express.Router();

router.use(requireAuth);

router.get('/', async (req, res) => {
  try {
    const bookmarks = await Bookmark.find({ userId: req.user._id }).populate({ path: 'trekId', match: { isModerated: true } });
    const valid = bookmarks.filter((b) => b.trekId !== null);

    return res.status(200).json(valid);
  } catch {
    return res.status(500).json({ error: 'Could not load saved treks.' });
  }
});

router.post('/', async (req, res) => {
  const { trekId } = req.body || {};
  if (!trekId || !isValidObjectId(trekId)) {
    return res.status(400).json({ error: 'Valid trekId is required.' });
  }

  try {
    const trekExists = await Trek.exists({ _id: trekId, isModerated: true });
    if (!trekExists) {
      return res.status(404).json({ error: 'Trek not found.' });
    }

    const existing = await Bookmark.findOne({ userId: req.user._id, trekId });
    if (existing) {
      return res.status(200).json(existing);
    }

    const bookmark = await Bookmark.create({ userId: req.user._id, trekId });
    return res.status(201).json(bookmark);
  } catch {
    return res.status(400).json({ error: 'Could not save trek.' });
  }
});

router.delete('/:trekId', async (req, res) => {
  const { trekId } = req.params;
  if (!isValidObjectId(trekId)) {
    return res.status(400).json({ error: 'Invalid trekId.' });
  }

  try {
    await Bookmark.findOneAndDelete({ userId: req.user._id, trekId });
    return res.status(200).json({ message: 'Removed' });
  } catch {
    return res.status(400).json({ error: 'Delete failed.' });
  }
});

module.exports = router;
