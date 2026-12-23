const express = require('express');
const {
  createReview,
  getReviewsByTrek,
  getReportedReviews,
  reportReview,
  resolveReview,
  deleteReview,
} = require('../controllers/reviewController');
const requireAuth = require('../middleware/requireAuth');
const upload = require('../middleware/upload');

const router = express.Router();
const { requireAdmin } = requireAuth;

router.get('/trek/:id', getReviewsByTrek);

router.use(requireAuth);

router.post('/', upload.array('photos', 5), createReview);
router.patch('/:id/report', reportReview);

router.get('/reported', requireAdmin, getReportedReviews);
router.patch('/:id/resolve', requireAdmin, resolveReview);
router.delete('/:id', deleteReview);

module.exports = router;
