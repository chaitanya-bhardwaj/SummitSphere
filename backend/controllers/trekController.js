const { resolveId, decorate } = require('../utils/catalog');
const { visible } = require('../middleware/requireAuth');
const Trek = require('../models/Trek');
const mongoose = require('mongoose');
const { z } = require('zod');
const { sendTrekCreatedEmail } = require('../utils/emailService');
const { uploadImageToCloudinary } = require('../middleware/upload');
const { isValidObjectId, escapeRegex, formatZodError, parseJsonField } = require('../middleware/validate');

const DIFFICULTIES = ['Easy', 'Moderate', 'Hard'];

const coordinatePairSchema = z
  .tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]);

const itineraryItemSchema = z.object({
  day: z.coerce.number().int().min(1),
  title: z.string().trim().min(1, 'Waypoint title is required').max(150),
  description: z.string().trim().max(1000).optional(),
  locationName: z.string().trim().max(150).optional(),
  coordinates: coordinatePairSchema,
});

const geometrySchema = z.object({
  type: z.literal('Point').default('Point'),
  coordinates: coordinatePairSchema,
});

const createTrekSchema = z.object({
  name: z.string().trim().min(2, 'Trek name must be at least 2 characters').max(120),
  state: z.string().trim().min(2, 'State/region is required').max(80),
  difficulty: z.enum(DIFFICULTIES),
  duration: z.coerce.number().int().min(1, 'Duration must be at least 1 day').max(60),
  maxAltitude: z.coerce.number().min(0, 'Altitude cannot be negative').max(30000),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(5000),
  startPoint: z.string().trim().max(120).optional(),
  endPoint: z.string().trim().max(120).optional(),
  itinerary: z.array(itineraryItemSchema).default([]),
  geometry: geometrySchema,
});

const updateTrekSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  state: z.string().trim().min(2).max(80).optional(),
  difficulty: z.enum(DIFFICULTIES).optional(),
  duration: z.coerce.number().int().min(1).max(60).optional(),
  maxAltitude: z.coerce.number().min(0).max(30000).optional(),
  description: z.string().trim().min(10).max(5000).optional(),
  startPoint: z.string().trim().max(120).optional(),
  endPoint: z.string().trim().max(120).optional(),
});

const createTrek = async (req, res) => {
  try {
    const rawItinerary = parseJsonField(req.body.itinerary, []);
    const rawGeometry = parseJsonField(req.body.geometry, undefined);

    if (rawItinerary === null) {
      return res.status(400).json({ error: 'Invalid itinerary JSON format' });
    }
    if (rawGeometry === null) {
      return res.status(400).json({ error: 'Invalid geometry JSON format' });
    }

    const parsed = createTrekSchema.safeParse({
      ...req.body,
      itinerary: rawItinerary,
      geometry: rawGeometry,
    });

    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error) });
    }

    let imageUrl = '';
    if (req.file) {
      imageUrl = await uploadImageToCloudinary(req.file, 'trek_expeditions');
    } else if (typeof req.body.imageUrl === 'string' && req.body.imageUrl.trim()) {
      imageUrl = req.body.imageUrl.trim();
    }

    if (!imageUrl) {
      return res.status(400).json({ error: 'Please upload a cover photo for your trek' });
    }

    const trek = await Trek.create({
      ...parsed.data,
      imageUrl,
      user_id: req.user._id,
      isModerated: req.user.role === 'admin',
    });

    sendTrekCreatedEmail(req.user.email, trek.name).catch((err) => {
      console.error('Trek email failed:', err.message);
    });

    return res.status(201).json(trek);
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
};

const getTreks = async (req, res) => {
  try {
    const { name, difficulty, state, duration, lat, lng, sort, user_id } = req.query;
    const query = { isModerated: true };

    if (typeof name === 'string' && name.trim()) {
      query.name = { $regex: escapeRegex(name.trim()), $options: 'i' };
    }
    if (typeof difficulty === 'string' && DIFFICULTIES.includes(difficulty)) {
      query.difficulty = difficulty;
    }
    if (typeof state === 'string' && state.trim()) {
      query.state = state.trim();
    }
    if (typeof user_id === 'string' && user_id.trim()) {
      if (!isValidObjectId(user_id.trim())) {
        return res.status(400).json({ error: 'Invalid user_id filter' });
      }
      if (req.user?._id.toString() === user_id || req.user?.role === 'admin') delete query.isModerated;
      query.user_id = new mongoose.Types.ObjectId(user_id.trim());
    }

    if (duration === 'short') query.duration = { $lte: 3 };
    if (duration === 'medium') query.duration = { $gte: 4, $lte: 7 };
    if (duration === 'long') query.duration = { $gte: 8 };

    if (lat !== undefined && lng !== undefined && lat !== '' && lng !== '' && lat !== 'null' && lng !== 'null') {
      const parsedLat = Number(lat);
      const parsedLng = Number(lng);
      if (
        !Number.isFinite(parsedLat) ||
        !Number.isFinite(parsedLng) ||
        parsedLat < -90 ||
        parsedLat > 90 ||
        parsedLng < -180 ||
        parsedLng > 180
      ) {
        return res.status(400).json({ error: 'Invalid coordinates' });
      }

      const treks = await Trek.aggregate([
        {
          $geoNear: {
            near: { type: 'Point', coordinates: [parsedLng, parsedLat] },
            distanceField: 'dist',
            maxDistance: 1000000,
            spherical: true,
            query,
          },
        },
        {
          $lookup: {
            from: 'users',
            localField: 'user_id',
            foreignField: '_id',
            as: 'owner',
            pipeline: [{ $project: { name: 1 } }],
          },
        },
        {
          $addFields: {
            user_id: { $ifNull: [{ $arrayElemAt: ['$owner', 0] }, '$user_id'] },
          },
        },
        { $project: { owner: 0, lines: 0, guide: 0, terrain: 0 } },
      ]);

      return res.status(200).json(treks);
    }

    let sortOption = { createdAt: -1 };
    if (sort === 'alt-high') sortOption = { maxAltitude: -1 };
    else if (sort === 'alt-low') sortOption = { maxAltitude: 1 };
    else if (sort === 'dur-long') sortOption = { duration: -1 };
    else if (sort === 'dur-short') sortOption = { duration: 1 };

    const treks = await Trek.find(query).populate('user_id', 'name').sort(sortOption);
    return res.status(200).json(treks);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};

const getTrek = async (req, res) => {
  const id = resolveId(req.params.id);
  if (!isValidObjectId(id)) {
    return res.status(404).json({ error: 'No such trek exists' });
  }

  try {
    const trek = await Trek.findOne({ _id: id, ...visible(req.user) }).select('+lines +guide').populate('user_id', 'name').lean();
    if (!trek) {
      return res.status(404).json({ error: 'No such trek exists' });
    }
    return res.status(200).json(decorate(trek));
  } catch {
    return res.status(500).json({ error: 'Could not retrieve trek' });
  }
};

const deleteTrek = async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    return res.status(404).json({ error: 'Trek not found' });
  }

  try {
    const trek = await Trek.findById(id);
    if (!trek) return res.status(404).json({ error: 'Trek not found' });

    const isOwner = trek.user_id.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      return res.status(403).json({ error: 'Unauthorized to delete this trek' });
    }

    await Promise.all([
      Trek.findByIdAndDelete(id),
      mongoose.models.Review?.deleteMany({ trekId: id }),
      mongoose.models.Bookmark?.deleteMany({ trekId: id }),
      mongoose.models.Trip?.deleteMany({ trekId: id }),
    ]);
    return res.status(200).json({ message: 'Trek deleted.' });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
};

const updateTrek = async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    return res.status(404).json({ error: 'Trek not found' });
  }

  try {
    const trek = await Trek.findById(id);
    if (!trek) return res.status(404).json({ error: 'Trek not found' });

    const isOwner = trek.user_id.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    const parsed = updateTrekSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error) });
    }

    const updates = { ...parsed.data };
    if (!isAdmin) updates.isModerated = false;
    if (req.file) {
      updates.photo = null;
      updates.imageUrl = await uploadImageToCloudinary(req.file, 'trek_expeditions');
    }

    const updatedTrek = await Trek.findByIdAndUpdate(id, updates, {
      returnDocument: 'after',
      runValidators: true,
    });
    return res.status(200).json(updatedTrek);
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
};

module.exports = {
  createTrek,
  getTrek,
  getTreks,
  deleteTrek,
  updateTrek,
};
