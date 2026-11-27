import mongoose from "mongoose";

let memoryServer = null;

// Connects to MONGO_URI, or starts an in-memory MongoDB when it is empty.
// Returns true when the in-memory server is used (caller auto-seeds).
export async function connectDB() {
  let uri = (process.env.MONGO_URI || "").trim();
  let inMemory = false;
  if (!uri) {
    const { MongoMemoryServer } = await import("mongodb-memory-server");
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri("bitedash");
    inMemory = true;
    console.log("[db] MONGO_URI empty - using in-memory MongoDB");
  }
  await mongoose.connect(uri);
  console.log("[db] connected");
  return inMemory;
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();
}
