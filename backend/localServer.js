const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
require('dotenv').config();

const { createApp } = require('./app');
const User = require('./models/User');
const Trek = require('./models/Trek');
const { seedDatabase } = require('./seed');

const PORT = Number(process.env.PORT || 5000);

async function startLocal() {
  if (!process.env.JWT_SECRET) {
    process.env.JWT_SECRET = require('node:crypto').randomBytes(32).toString('hex');
  }

  // Never put demo credentials or sample data into a configured database.
  const mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await Trek.syncIndexes();

  let admin = await User.findOne({ email: 'admin@summitsphere.local' });
  if (!admin) {
    admin = await User.create({
      name: 'Demo Admin',
      email: 'admin@summitsphere.local',
      password: 'password123',
      role: 'admin',
    });
  }

  let explorer = await User.findOne({ email: 'explorer@summitsphere.local' });
  if (!explorer) {
    explorer = await User.create({
      name: 'Demo Explorer',
      email: 'explorer@summitsphere.local',
      password: 'password123',
      role: 'user',
    });
  }

  const trekCount = await Trek.countDocuments();
  if (trekCount === 0) {
    await seedDatabase({ force: true, userId: admin._id });
  }

  const app = createApp({ connection: mongoose.connection });
  const server = app.listen(PORT, '127.0.0.1', () => {
    console.log(`SummitSphere API ready at http://localhost:${PORT}`);
    console.log('Demo Admin:    admin@summitsphere.local / password123');
    console.log('Demo Explorer: explorer@summitsphere.local / password123');
  });

  const shutdown = async () => {
    server.close();
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startLocal().catch((err) => {
  console.error('Local startup failed:', err);
  process.exit(1);
});
