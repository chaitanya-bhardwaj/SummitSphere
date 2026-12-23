const Review = require('../models/Review');
const Trek = require('../models/Trek');
const { z } = require('zod');
const { uploadImageToCloudinary } = require('../middleware/upload');
const { isValidObjectId, formatZodError } = require('../middleware/validate');
const { resolveId } = require('../utils/catalog');

const createReviewSchema = z.object({
  trekId: z.string().refine(isValidObjectId, 'Invalid trekId'),
  rating: z.coerce.number().int().min(1, 'Rating must be between 1 and 5').max(5, 'Rating must be between 1 and 5'),
  comment: z.string().trim().max(1000, 'Comment must be 1000 characters or fewer').optional().default(''),
  userName: z.string().trim().max(80).optional(),
});

const createReview = async (req, res) => {
  const parsed = createReviewSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: formatZodError(parsed.error) });
  }

  try {
    const trekExists = await Trek.exists({ _id: parsed.data.trekId, isModerated: true });
    if (!trekExists) {
      return res.status(404).json({ error: 'Trek not found' });
    }

    const photoUrls = req.files?.length
      ? await Promise.all(req.files.map((file) => uploadImageToCloudinary(file, 'trek_reviews')))
      : [];

    const review = await Review.create({
      trekId: parsed.data.trekId,
      userId: req.user._id.toString(),
      userName: req.user.name,
      rating: parsed.data.rating,
      comment: parsed.data.comment,
      photos: photoUrls.filter(Boolean),
      isReported: false,
    });

    return res.status(201).json(review);
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
};

const getReportedReviews = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    const reported = await Review.find({ isReported: true })
      .populate('trekId', 'name')
      .sort({ createdAt: -1 });
    return res.status(200).json(reported);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};

const getReviewsByTrek = async (req, res) => {
  const id = resolveId(req.params.id);
  if (!isValidObjectId(id)) {
    return res.status(400).json({ error: 'Invalid trek id' });
  }

  try {
    if (!await Trek.exists({ _id: id, isModerated: true })) return res.status(404).json({ error: 'Trek not found.' });
    const reviews = await Review.find({ trekId: id }).sort({ createdAt: -1 });
    return res.status(200).json(reviews);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};

const reportReview = async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    return res.status(404).json({ error: 'Review not found' });
  }

  try {
    const review = await Review.findByIdAndUpdate(id, { isReported: true }, { returnDocument: 'after' });
    if (!review) return res.status(404).json({ error: 'Review not found' });
    return res.status(200).json({ message: 'Review flagged for admin review.', review });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
};

const resolveReview = async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Unauthorized' });
  }

  const { id } = req.params;
  if (!isValidObjectId(id)) {
    return res.status(404).json({ error: 'Review not found' });
  }

  try {
    const review = await Review.findByIdAndUpdate(id, { isReported: false }, { returnDocument: 'after' });
    if (!review) return res.status(404).json({ error: 'Review not found' });
    return res.status(200).json(review);
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
};

const deleteReview = async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    return res.status(404).json({ error: 'Review not found' });
  }

  try {
    const review = await Review.findById(id);
    if (!review) return res.status(404).json({ error: 'Review not found' });

    const isAdmin = req.user.role === 'admin';
    const isOwner = review.userId && review.userId.toString() === req.user._id.toString();

    if (isAdmin && !isOwner) {
      if (!review.isReported) {
        return res.status(403).json({
          error: 'Admins can only delete reviews flagged by the community.',
        });
      }
    } else if (!isOwner) {
      return res.status(403).json({ error: 'Unauthorized to delete this review.' });
    }

    await review.deleteOne();
    return res.status(200).json({ message: 'Review deleted.' });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
};

module.exports = {
  createReview,
  getReviewsByTrek,
  getReportedReviews,
  reportReview,
  resolveReview,
  deleteReview,
};
