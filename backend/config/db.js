const mongoose = require('mongoose');

let memoryServer = null;
let connectPromise = null;

async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }
  if (connectPromise) {
    return connectPromise;
  }

  const isVercel = process.env.VERCEL === '1';
  const mongoUri = process.env.MONGO_URI || (!isVercel ? 'mongodb://127.0.0.1:27017/socialconnect' : '');
  const mode = (process.env.USE_IN_MEMORY_DB || 'auto').toLowerCase();

  if (isVercel && !mongoUri) {
    throw new Error(
      'MONGO_URI environment variable is required on Vercel. Add your MongoDB Atlas connection string in Vercel Project Settings -> Environment Variables.'
    );
  }

  if (mode === 'true' && !isVercel && process.env.NODE_ENV !== 'production') {
    connectPromise = startMemoryMongo().finally(() => {
      connectPromise = null;
    });
    return connectPromise;
  }

  connectPromise = mongoose
    .connect(mongoUri, {
      serverSelectionTimeoutMS: isVercel ? 8000 : 3000,
    })
    .then((conn) => {
      console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
      return conn;
    })
    .catch((err) => {
      if (mode === 'auto' && !isVercel && process.env.NODE_ENV !== 'production') {
        console.warn(
          `Local MongoDB unavailable (${err.message}). Starting embedded MongoDB memory server for development...`
        );
        return startMemoryMongo();
      }
      throw err;
    })
    .finally(() => {
      connectPromise = null;
    });

  return connectPromise;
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
