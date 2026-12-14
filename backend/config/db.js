const mongoose = require('mongoose');

let memoryServer = null;

async function connectDB() {
  const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/socialconnect';
  const mode = (process.env.USE_IN_MEMORY_DB || 'auto').toLowerCase();

  if (mode === 'true') {
    return startMemoryMongo();
  }

  try {
    const conn = await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 3000,
    });
    console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
    return conn;
  } catch (err) {
    if (mode === 'auto' && process.env.NODE_ENV !== 'production') {
      console.warn(
        `Local MongoDB unavailable (${err.message}). Starting embedded MongoDB memory server for development...`
      );
      return startMemoryMongo();
    }
    throw err;
  }
}

async function startMemoryMongo() {
  let MongoMemoryServer;
  try {
    ({ MongoMemoryServer } = require('mongodb-memory-server'));
  } catch (_) {
    throw new Error(
      'MongoDB is not reachable at MONGO_URI and mongodb-memory-server is not installed. Run "npm install" in backend/ or start MongoDB.'
    );
  }
  memoryServer = await MongoMemoryServer.create({
    instance: { dbName: 'socialconnect' },
  });
  const uri = memoryServer.getUri();
  const conn = await mongoose.connect(uri);
  console.log(`Embedded MongoDB connected: ${uri}`);
  return conn;
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = { connectDB, disconnectDB };
