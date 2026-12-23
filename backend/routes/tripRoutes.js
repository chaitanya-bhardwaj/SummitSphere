const express = require('express');
const mongoose = require('mongoose');
const { randomBytes } = require('node:crypto');
const { z } = require('zod');
const Trek = require('../models/Trek');
const requireAuth = require('../middleware/requireAuth');
const { isValidObjectId, formatZodError } = require('../middleware/validate');

const schema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  trekId: { type: mongoose.Schema.Types.ObjectId, ref: 'Trek', required: true },
  name: String, start: String, people: Number,
  travel: Number, food: Number, stay: Number, other: Number,
  days: [String], items: [{ _id: false, name: String, packed: Boolean }],
  notes: String, completed: Boolean,
  shareKey: { type: String, unique: true, sparse: true },
}, { timestamps: true });
const Trip = mongoose.model('Trip', schema);
const money = z.number().int().min(0).max(10000000);
const input = z.object({
  trekId: z.string().refine(isValidObjectId),
  start: z.iso.date(),
  people: z.number().int().min(1).max(100),
  travel: money, food: money, stay: money, other: money,
  days: z.array(z.string().trim().min(1).max(1200)).min(1).max(60),
  items: z.array(z.object({ name: z.string().trim().min(1).max(300), packed: z.boolean() })).max(100),
  notes: z.string().trim().max(4000),
  completed: z.boolean(),
}).refine(t => !t.completed || Date.parse(t.start) + (t.days.length - 1) * 86400000 <= Date.now() + 19800000,
  { message: 'Choose a trip that has already ended to mark it complete.' });

const router = express.Router();
const missing = res => res.status(404).json({ error: 'Trip not found.' });

router.get('/shared/:key', async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  const trip = await Trip.findOne({ shareKey: req.params.key }).select('name trekId start days -_id').lean();
  if (!trip || !await Trek.exists({ _id: trip.trekId, isModerated: true })) return missing(res);
  res.json(trip);
});

router.use(requireAuth);
router.get('/', async (req, res) => res.json(await Trip.find({ owner: req.user._id }).sort({ start: -1 })));
router.param('id', (req, res, next, id) => {
  if (!isValidObjectId(id)) return missing(res);
  req.ownedTrip = { owner: req.user._id, _id: id };
  next();
});
router.get('/:id', async (req, res) => {
  const trip = await Trip.findOne(req.ownedTrip);
  return trip ? res.json(trip) : missing(res);
});

async function save(req, res) {
  const result = input.safeParse(req.body);
  if (!result.success) return res.status(400).json({ error: formatZodError(result.error) });
  const trek = await Trek.findOne({ _id: result.data.trekId, isModerated: true }).select('name');
  if (!trek) return missing(res);
  const fields = { ...result.data, name: trek.name };
  if (!req.ownedTrip) return res.status(201).json(await Trip.create({ ...fields, owner: req.user._id }));
  const trip = await Trip.findOneAndUpdate({ ...req.ownedTrip, trekId: trek._id }, { $set: fields }, { returnDocument: 'after' });
  return trip ? res.json(trip) : missing(res);
}
router.post('/', save);
router.put('/:id', save);
router.patch('/:id/share', async (req, res) => {
  if (typeof req.body?.enabled !== 'boolean') return res.status(400).json({ error: 'Choose a sharing setting.' });
  const update = req.body.enabled ? { $set: { shareKey: randomBytes(24).toString('hex') } } : { $unset: { shareKey: 1 } };
  const trip = await Trip.findOneAndUpdate(req.ownedTrip, update, { returnDocument: 'after' });
  return trip ? res.json(trip) : missing(res);
});
router.delete('/:id', async (req, res) => {
  const trip = await Trip.findOneAndDelete(req.ownedTrip);
  return trip ? res.status(204).end() : missing(res);
});
module.exports = router;
