/**
 * Backfill script: Compute and store aggregate stats (averageRating, totalReviews,
 * jobsCompleted, successRate) on every TradePersonProfile document.
 *
 * Usage:
 *   npx ts-node -r tsconfig-paths/register scripts/backfill-tradeperson-profile-stats.ts
 *
 * Prerequisites:
 *   - MONGO_URI environment variable must be set in .env
 *   - tsconfig-paths is available (usually via ts-node)
 *   - Run from the project root directory
 */
import 'dotenv/config';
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

  // Discover collection names
  const collections = await db.listCollections().toArray();
  const collectionNames = collections.map((c) => c.name);

  const profileCollectionName = collectionNames.find((name) =>
    name.toLowerCase().includes('tradepersonprofile') || name.toLowerCase().includes('trade_person_profile'),
  );

  const reviewCollectionName = collectionNames.find((name) =>
    name.toLowerCase().includes('review'),
  );

  const jobRequestCollectionName = collectionNames.find((name) =>
    name.toLowerCase().includes('jobrequest') || name.toLowerCase().includes('job_request'),
  );

  if (!profileCollectionName) {
    console.error('Could not find TradePersonProfile collection');
    console.log('Available collections:', collectionNames.join(', '));
    await mongoose.disconnect();
    process.exit(1);
  }

  console.log(`Using collections:`);
  console.log(`  TradePersonProfile: "${profileCollectionName}"`);
  console.log(`  Review:             "${reviewCollectionName || 'NOT FOUND'}"`);
  console.log(`  JobRequest:         "${jobRequestCollectionName || 'NOT FOUND'}"`);

  const profiles = db.collection(profileCollectionName);
  const reviewsColl = reviewCollectionName ? db.collection(reviewCollectionName) : null;
  const jobsColl = jobRequestCollectionName ? db.collection(jobRequestCollectionName) : null;

  const cursor = profiles.find({});
  let totalUpdated = 0;

  for await (const profile of cursor) {
    const userId = profile.user;
    if (!userId) continue;

    const userIdStr = userId.toString();

    // Get all reviews for this trade person
    const reviews = reviewsColl
      ? await reviewsColl.find({ tradePerson: userId }).toArray()
      : [];

    const totalReviews = reviews.length;

    // Compute average rating
    let averageRating = 0;
    if (totalReviews > 0) {
      const ratingSum = reviews.reduce((sum, r: any) => sum + (r.rating || 0), 0);
      averageRating = Math.round((ratingSum / totalReviews) * 100) / 100;
    }

    // Count completed jobs
    let jobsCompleted = 0;
    if (jobsColl) {
      jobsCompleted = await jobsColl.countDocuments({
        tradespersonId: userId,
        status: 'COMPLETED',
      });
    }

    // Calculate success rate: reviews with rating >= 3 / total reviews
    const successfulReviews = reviews.filter((r: any) => (r.rating || 0) >= 3).length;
    const successRate = totalReviews > 0 ? Math.round((successfulReviews / totalReviews) * 100) : 0;

    // Update the profile document
    await profiles.updateOne(
      { _id: profile._id },
      {
        $set: {
          averageRating,
          totalReviews,
          jobsCompleted,
          successRate,
        },
      },
    );

    totalUpdated++;
    if (totalUpdated % 50 === 0) {
      console.log(`Progress: ${totalUpdated} profiles updated`);
    }
  }

  console.log(`Backfill complete: ${totalUpdated} TradePersonProfile records updated with aggregate stats`);
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error('Backfill failed:', err);
  process.exit(1);
});
