const express = require('express');
const { getTreks, getTrek, createTrek, deleteTrek, updateTrek } = require('../controllers/trekController');
const requireAuth = require('../middleware/requireAuth');
const upload = require('../middleware/upload'); 

const Trek = require('../models/Trek');
const { profilePoints } = require('../utils/trails');
const { cached, elevations } = require('../utils/external');

const router = express.Router();

router.get('/catalog', require('../utils/catalog').catalogue);
router.get('/regions', async (_req, res) => {
  res.set('Cache-Control', 'public, max-age=600');
  const states = await Trek.distinct('state', { isModerated: true });
  res.json({ states: states.sort() });
});

router.get('/:id/elevation', async (req, res) => {
  const { id } = req.params;
  if (!/^[a-f0-9]{24}$/i.test(id)) return res.status(400).json({ error: 'Invalid trek ID.' });
  const trek = await Trek.findOne({ _id: id, isModerated: true }).select('geometry itinerary updatedAt +lines +terrain').lean();
  if (!trek) return res.status(404).json({ error: 'Trek not found.' });
  try {
    if (trek.terrain?.key === trek.updatedAt?.toISOString() && trek.terrain?.value) {
      res.set('Cache-Control', 'public, max-age=86400');
      return res.json(trek.terrain.value);
    }
    const result = await cached('terrain:' + id + trek.updatedAt, async () => {
      const waypoints = trek.itinerary.filter(day => day.coordinates?.length === 2);
      const points = trek.lines?.length ? profilePoints(trek.lines)
        : waypoints.length > 1 ? waypoints.slice(0, 80).map((day, i) => ({ km: i, coordinates: day.coordinates }))
          : [{ km: 0, coordinates: trek.geometry.coordinates }];
      const value = {
        kind: trek.lines?.length ? 'track' : points.length > 1 ? 'waypoints' : 'pin',
        partial: trek.lines?.length > 1,
        samples: await elevations(points),
      };
      await Trek.updateOne({ _id: id, updatedAt: trek.updatedAt },
        { $set: { terrain: { key: trek.updatedAt.toISOString(), value } } }, { timestamps: false });
      return value;
    }, 86400000);
    res.json(result);
  } catch {
    res.status(503).json({ error: 'Terrain data is temporarily unavailable.' });
  }
});

router.get('/', requireAuth.optional, getTreks);
router.get('/:id', requireAuth.optional, getTrek);

router.use(requireAuth);

router.post('/', upload.single('image'), createTrek);
router.delete('/:id', deleteTrek);
router.patch('/:id', upload.single('image'), updateTrek);

module.exports = router;