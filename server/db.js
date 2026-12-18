import { MongoClient } from "mongodb";

export async function connect() {
  if (!process.env.MONGODB_URI) throw new Error("Set MONGODB_URI in .env.");
  const client = new MongoClient(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 5000,
  });
  try {
    await client.connect();
    const incidents = client
      .db(process.env.MONGODB_DB || "shiftlog")
      .collection("incidents");
    await incidents.createIndex({ updatedAt: -1 });
    return { client, incidents };
  } catch (error) {
    await client.close();
    throw error;
  }
}
