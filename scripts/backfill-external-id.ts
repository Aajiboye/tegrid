/**
 * Migration script: Backfill `externalId` for all TradePerson records
 * that don't have one yet.
 *
 * Usage:
 *   npx ts-node -r tsconfig-paths/register scripts/backfill-external-id.ts
 *
 * Prerequisites:
 *   - MONGO_URI environment variable must be set in .env
 *   - tsconfig-paths is available (usually via ts-node)
 *   - Run from the project root directory
 */
import 'dotenv/config';
import { randomUUID } from 'crypto';
import mongoose from 'mongoose';

const MONGO_URI = process.env.MONGO_URI;
if (!MONGO_URI) {
  console.error('MONGO_URI environment variable is required');
  process.exit(1);
}

async function main() {
  await mongoose.connect(MONGO_URI);
  console.log('Connected to MongoDB');

  const db = mongoose.connection.db!;

  // Try to find the correct collection name
  const collections = await db.listCollections().toArray();
  const tradePersonCollectionName = collections
    .map((c) => c.name)
    .find(
      (name) =>
        name.toLowerCase().includes('trade') && name.toLowerCase().includes('person'),
    );

  if (!tradePersonCollectionName) {
    console.error('Could not find a TradePerson collection in the database');
    console.log(
      'Available collections:',
      collections.map((c) => c.name).join(', '),
    );
    await mongoose.disconnect();
    process.exit(1);
  }

  console.log(`Using collection: "${tradePersonCollectionName}"`);

  const collection = db.collection(tradePersonCollectionName);

  // Find all documents missing externalId (either field doesn't exist or is null)
  const cursor = collection.find({
    $or: [
      { externalId: { $exists: false } },
      { externalId: null },
    ],
  });

  let totalUpdated = 0;
  const batchSize = 100;
  let batch: mongoose.AnyObject[] = [];

  for await (const doc of cursor) {
    batch.push(doc);
    if (batch.length >= batchSize) {
      await processBatch(collection, batch);
      totalUpdated += batch.length;
      console.log(`Progress: ${totalUpdated} records updated`);
      batch = [];
    }
  }

  // Process remaining documents
  if (batch.length > 0) {
    await processBatch(collection, batch);
    totalUpdated += batch.length;
  }

  console.log(`Backfill complete: ${totalUpdated} records updated with unique externalId`);
  await mongoose.disconnect();
}

async function processBatch(
  collection: mongoose.Collection,
  docs: mongoose.AnyObject[],
) {
  const bulkOps = docs.map((doc) => ({
    updateOne: {
      filter: { _id: doc._id },
      update: { $set: { externalId: randomUUID() } },
    },
  }));
  await collection.bulkWrite(bulkOps);
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
