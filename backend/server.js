const mongoose = require('mongoose');
require('dotenv').config();

const { createApp } = require('./app');
const Trek = require('./models/Trek');
const { seedDatabase } = require('./seed');

if (!process.env.MONGO_URI) {
  console.error('Missing MONGO_URI environment variable.');
  process.exit(1);
}

if (!process.env.JWT_SECRET) {
  console.error('Missing JWT_SECRET environment variable.');
  process.exit(1);
}

const app = createApp({ connection: mongoose.connection });

mongoose
  .connect(process.env.MONGO_URI)
  .then(async () => {
    await Trek.syncIndexes();
    await seedDatabase({ silent: true });
    console.log('Connected to MongoDB');
    const PORT = process.env.PORT || 5000;
    app.listen(PORT, () => console.log(`SummitSphere API listening on port ${PORT}`));
  })
  .catch((err) => {
    console.error('Connection Error:', err.message);
    process.exit(1);
  });
