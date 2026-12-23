if (require.main === module) require('dotenv').config();
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const Trek = require('./models/Trek');
const User = require('./models/User');
const Review = require('./models/Review');
const Bookmark = require('./models/Bookmark');


function readTrack(trek) {
  const file = trek.osmId || (trek.wayIds?.length && 'way-' + trek.wayIds[0]);
  if (file) return JSON.parse(fs.readFileSync(path.join(__dirname, 'tracks', file + '.json'), 'utf8'));
}

const SYSTEM_OWNER_ID = new mongoose.Types.ObjectId('65f000000000000000000000');

const seedDatabase = async ({ force = false, userId = null, silent = false } = {}) => {
  const treksPath = path.join(__dirname, 'treksSeed.json');
  const treksData = JSON.parse(fs.readFileSync(treksPath, 'utf-8'));

  const existingCount = await Trek.countDocuments();
  if (existingCount > 0 && !force) {
    if (!silent) {
      console.log(`Database already has ${existingCount} treks. Re-run with --force to reset.`);
    }
    return { treksSeeded: 0, skipped: true };
  }

  const owner = userId ? await User.findById(userId) : await User.findOne();
  const ownerId = owner ? owner._id : SYSTEM_OWNER_ID;

  await Promise.all([
    Trek.deleteMany({}),
    Review.deleteMany({}),
    Bookmark.deleteMany({}),
  ]);

  const treks = treksData.map((t) => ({
    ...t,
    user_id: ownerId,
    isModerated: true,
    lines: readTrack(t),
  }));

  await Trek.insertMany(treks);
  console.log(`Success: ${treks.length} treks seeded.`);
  return { treksSeeded: treks.length, skipped: false };
};

module.exports = { seedDatabase, readTrack };

if (require.main === module) {
  const force = process.argv.includes('--force');
  mongoose
    .connect(process.env.MONGO_URI)
    .then(() => seedDatabase({ force }))
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err.message);
      process.exit(1);
    });
}
