import 'dotenv/config';
import mongoose, { Types } from 'mongoose';

type JobTypeDoc = {
  _id: Types.ObjectId;
  categorySlug?: string;
  title?: string;
  serviceCategory?: string;
  createdAt?: Date;
  updatedAt?: Date;
};

type CollectionMap = {
  jobTypes: string;
  tradePeople?: string;
  tradePersonKycProfiles?: string;
  tradePersonProfiles?: string;
  jobRequests?: string;
  trainings?: string;
  hazards?: string;
  questionsBanks?: string;
};

type Mapping = {
  old: JobTypeDoc;
  next: JobTypeDoc;
  reason?: string;
};

const MONGO_URI = process.env.MONGO_URI || process.env.DATABASE_URL || 'mongodb+srv://abrahamajiboye106_db_user:dXkYsrDhr68v8wWq@teg-dev.rykcrso.mongodb.net/?appName=teg-dev';

if (!MONGO_URI) {
  console.error('MONGO_URI or DATABASE_URL environment variable is required');
  process.exit(1);
}

const hasFlag = (flag: string) => process.argv.includes(flag);
const APPLY = hasFlag('--apply');
const DELETE_LEGACY = hasFlag('--delete-legacy');

const LEGACY_TITLE_OVERRIDES: Record<string, string[]> = {
  plumbing: ['Plumbing & Sanitation', 'Plumbing and Sanitation', 'Plumber'],
  carpentry: ['Finishes & Minor Repairs', 'Finishes and Minor Repairs', 'Carpenter', 'Woodwork'],
  electrical: ['Domestic Electrician', 'Electrician', 'Electrical Installation'],
  painting: ['Painter & Decorator', 'Painter and Decorator', 'Painting and Decorating', 'Decorator'],
};

function normalize(value?: string | null): string {
  return (value || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function tokenize(value?: string | null): string[] {
  return normalize(value)
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function toTokenSet(value?: string | null): Set<string> {
  const stopWords = new Set(['and', 'the', 'a', 'an', 'of']);
  return new Set(tokenize(value).filter((t) => !stopWords.has(t)));
}

function scoreTitleSimilarity(legacyTitle: string, modernTitle: string): number {
  const legacyNorm = normalize(legacyTitle);
  const modernNorm = normalize(modernTitle);

  if (!legacyNorm || !modernNorm) return 0;
  if (legacyNorm === modernNorm) return 100;

  let score = 0;
  if (modernNorm.includes(legacyNorm)) score += 4;
  if (legacyNorm.includes(modernNorm)) score += 2;

  const legacyTokens = toTokenSet(legacyTitle);
  const modernTokens = toTokenSet(modernTitle);

  if (legacyTokens.size && modernTokens.size) {
    const intersection = [...legacyTokens].filter((token) => modernTokens.has(token)).length;
    score += (intersection / legacyTokens.size) * 4;
    score += (intersection / modernTokens.size) * 2;
  }

  return score;
}

function pickBestCandidateForHint(hint: string, modern: JobTypeDoc[]): { match?: JobTypeDoc; score: number } {
  let best: JobTypeDoc | undefined;
  let bestScore = 0;
  const hintNorm = normalize(hint);

  for (const candidate of modern) {
    const candidateTitle = getTradeName(candidate);
    const candidateNorm = normalize(candidateTitle);
    if (!candidateNorm) continue;

    if (candidateNorm === hintNorm) {
      return { match: candidate, score: 100 };
    }

    let score = scoreTitleSimilarity(hint, candidateTitle);
    if (candidateNorm.includes(hintNorm)) score += 1;
    if (hintNorm.includes(candidateNorm)) score += 0.5;

    if (score > bestScore) {
      bestScore = score;
      best = candidate;
    }
  }

  return { match: best, score: bestScore };
}

function pickModernBySimilarity(legacy: JobTypeDoc, modern: JobTypeDoc[]): { match?: JobTypeDoc; reason?: string } {
  const legacyTitle = getTradeName(legacy);
  const legacyKey = normalize(legacyTitle);
  if (!legacyKey) return {};

  const explicitTargetTitles = LEGACY_TITLE_OVERRIDES[legacyKey];
  if (explicitTargetTitles?.length) {
    let bestFromHints: JobTypeDoc | undefined;
    let bestHint = '';
    let bestHintScore = 0;

    for (const hint of explicitTargetTitles) {
      const { match, score } = pickBestCandidateForHint(hint, modern);
      if (match && score > bestHintScore) {
        bestFromHints = match;
        bestHintScore = score;
        bestHint = hint;
      }
    }

    if (bestFromHints && bestHintScore >= 4) {
      return {
        match: bestFromHints,
        reason: `explicit override (${legacyTitle} ~= ${bestHint}, score ${bestHintScore.toFixed(2)})`,
      };
    }
  }

  let best: JobTypeDoc | undefined;
  let bestScore = 0;

  for (const candidate of modern) {
    const candidateTitle = getTradeName(candidate);
    const score = scoreTitleSimilarity(legacyTitle, candidateTitle);
    if (score > bestScore) {
      bestScore = score;
      best = candidate;
    }
  }

  if (best && bestScore >= 4) {
    return {
      match: best,
      reason: `similarity score ${bestScore.toFixed(2)}`,
    };
  }

  return {};
}

function getTradeName(doc: JobTypeDoc): string {
  return doc.title?.trim() || '';
}

function byCreatedAtDesc(a: JobTypeDoc, b: JobTypeDoc): number {
  const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
  const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
  return bTime - aTime;
}

async function resolveCollectionName(
  db: mongoose.mongo.Db,
  candidates: string[],
): Promise<string | undefined> {
  const collections = await db.listCollections().toArray();
  const names = new Set(collections.map((c) => c.name));
  return candidates.find((candidate) => names.has(candidate));
}

async function resolveCollections(db: mongoose.mongo.Db): Promise<CollectionMap> {
  const jobTypes = await resolveCollectionName(db, ['jobtypes', 'job-types']);
  if (!jobTypes) {
    throw new Error('Could not find JobType collection (expected: jobtypes or job-types)');
  }

  const collections: CollectionMap = {
    jobTypes,
    tradePeople: await resolveCollectionName(db, ['tradepeople', 'trade-persons']),
    tradePersonKycProfiles: await resolveCollectionName(db, [
      'tradepersonkycprofiles',
      'trade-person-kyc-profiles',
      'tradepersonkycprofile',
    ]),
    tradePersonProfiles: await resolveCollectionName(db, [
      'tradepersonprofiles',
      'trade-person-profiles',
      'tradepersonprofile',
    ]),
    jobRequests: await resolveCollectionName(db, ['jobrequests', 'job-requests']),
    trainings: await resolveCollectionName(db, ['trainings', 'training']),
    hazards: await resolveCollectionName(db, ['hazards', 'hazard']),
    questionsBanks: await resolveCollectionName(db, ['questionsbanks', 'questions-bank', 'questionsbank']),
  };

  return collections;
}

function buildMappings(jobTypes: JobTypeDoc[]): {
  mappings: Mapping[];
  legacyTopFour: JobTypeDoc[];
  unmapped: JobTypeDoc[];
  ignoredLegacy: JobTypeDoc[];
} {
  const legacyAll = jobTypes
    .filter((jt) => !jt.categorySlug || !String(jt.categorySlug).trim())
    .sort(byCreatedAtDesc);

  const legacyTopFour = legacyAll.slice(0, 4);
  const ignoredLegacy = legacyAll.slice(4);

  const modern = jobTypes.filter((jt) => jt.categorySlug && String(jt.categorySlug).trim());

  const modernByName = new Map<string, JobTypeDoc>();
  for (const jt of modern) {
    const key = normalize(getTradeName(jt));
    if (!key) continue;
    if (!modernByName.has(key)) {
      modernByName.set(key, jt);
    }
  }

  const mappings: Mapping[] = [];
  const unmapped: JobTypeDoc[] = [];

  for (const oldDoc of legacyTopFour) {
    const key = normalize(getTradeName(oldDoc));
    let replacement = modernByName.get(key);
    let reason = replacement ? 'exact normalized title match' : undefined;

    if (!replacement) {
      const bySimilarity = pickModernBySimilarity(oldDoc, modern);
      replacement = bySimilarity.match;
      reason = bySimilarity.reason;
    }

    if (!replacement) {
      unmapped.push(oldDoc);
      continue;
    }

    mappings.push({ old: oldDoc, next: replacement, reason });
  }

  return { mappings, legacyTopFour, unmapped, ignoredLegacy };
}

async function countAffectedDocs(db: mongoose.mongo.Db, collections: CollectionMap, mappings: Mapping[]) {
  const stats = {
    tradePeople: 0,
    tradePersonKycProfiles: 0,
    tradePersonProfiles: 0,
    jobRequests: 0,
    trainings: 0,
    hazards: 0,
    questionsBanks: 0,
  };

  for (const { old } of mappings) {
    const oldId = old._id;
    const oldIdString = old._id.toString();

    if (collections.tradePeople) {
      stats.tradePeople += await db
        .collection(collections.tradePeople)
        .countDocuments({ mainTradeCategory: oldId });
    }

    if (collections.tradePersonKycProfiles) {
      stats.tradePersonKycProfiles += await db
        .collection(collections.tradePersonKycProfiles)
        .countDocuments({ mainTrade: oldIdString });
    }

    if (collections.tradePersonProfiles) {
      stats.tradePersonProfiles += await db
        .collection(collections.tradePersonProfiles)
        .countDocuments({ 'portfolio.projectCategory': oldId });
    }

    if (collections.jobRequests) {
      stats.jobRequests += await db
        .collection(collections.jobRequests)
        .countDocuments({ jobType: oldId });
    }

    if (collections.trainings) {
      stats.trainings += await db
        .collection(collections.trainings)
        .countDocuments({ jobTypes: oldId });
    }

    if (collections.hazards) {
      stats.hazards += await db
        .collection(collections.hazards)
        .countDocuments({ jobType: oldId });
    }

    if (collections.questionsBanks) {
      stats.questionsBanks += await db
        .collection(collections.questionsBanks)
        .countDocuments({ jobType: oldId });
    }
  }

  return stats;
}

async function updateArrayObjectIds(
  col: mongoose.mongo.Collection,
  fieldName: string,
  mappings: Mapping[],
): Promise<number> {
  const mapByOldId = new Map<string, string>(
    mappings.map((m) => [m.old._id.toString(), m.next._id.toString()]),
  );
  const oldObjectIds = mappings.map((m) => m.old._id);

  const docs = await col.find({ [fieldName]: { $in: oldObjectIds } }).toArray();
  if (!docs.length) return 0;

  const bulkOps: any[] = [];
  for (const doc of docs) {
    const current: any[] = Array.isArray(doc[fieldName]) ? doc[fieldName] : [];
    const replaced = current.map((value) => {
      const id = value?.toString?.() || String(value);
      const mapped = mapByOldId.get(id);
      return mapped ? new Types.ObjectId(mapped) : value;
    });

    bulkOps.push({
      updateOne: {
        filter: { _id: doc._id },
        update: { $set: { [fieldName]: replaced } },
      },
    });
  }

  if (!bulkOps.length) return 0;
  const result = await col.bulkWrite(bulkOps);
  return result.modifiedCount || 0;
}

async function applyMappings(db: mongoose.mongo.Db, collections: CollectionMap, mappings: Mapping[]) {
  const summary = {
    tradePeople: 0,
    tradePersonKycProfiles: 0,
    tradePersonProfiles: 0,
    jobRequests: 0,
    trainings: 0,
    hazards: 0,
    questionsBanks: 0,
    deletedLegacyJobTypes: 0,
  };

  for (const { old, next } of mappings) {
    const oldId = old._id;
    const newId = next._id;
    const oldIdString = oldId.toString();
    const newIdString = newId.toString();

    if (collections.tradePeople) {
      const res = await db.collection(collections.tradePeople).updateMany(
        { mainTradeCategory: oldId },
        { $set: { mainTradeCategory: newId } },
      );
      summary.tradePeople += res.modifiedCount;
    }

    if (collections.tradePersonKycProfiles) {
      const res = await db.collection(collections.tradePersonKycProfiles).updateMany(
        { mainTrade: oldIdString },
        { $set: { mainTrade: newIdString } },
      );
      summary.tradePersonKycProfiles += res.modifiedCount;
    }

    if (collections.tradePersonProfiles) {
      const res = await db.collection(collections.tradePersonProfiles).updateMany(
        { 'portfolio.projectCategory': oldId },
        { $set: { 'portfolio.$[entry].projectCategory': newId } },
        { arrayFilters: [{ 'entry.projectCategory': oldId }] },
      );
      summary.tradePersonProfiles += res.modifiedCount;
    }

    if (collections.jobRequests) {
      const res = await db.collection(collections.jobRequests).updateMany(
        { jobType: oldId },
        { $set: { jobType: newId } },
      );
      summary.jobRequests += res.modifiedCount;
    }

    if (collections.hazards) {
      const res = await db.collection(collections.hazards).updateMany(
        { jobType: oldId },
        { $set: { jobType: newId } },
      );
      summary.hazards += res.modifiedCount;
    }

    if (collections.questionsBanks) {
      const res = await db.collection(collections.questionsBanks).updateMany(
        { jobType: oldId },
        { $set: { jobType: newId } },
      );
      summary.questionsBanks += res.modifiedCount;
    }
  }

  if (collections.trainings) {
    summary.trainings = await updateArrayObjectIds(
      db.collection(collections.trainings),
      'jobTypes',
      mappings,
    );
  }

  if (DELETE_LEGACY) {
    const oldIds = mappings.map((m) => m.old._id);
    const deleteResult = await db
      .collection(collections.jobTypes)
      .deleteMany({ _id: { $in: oldIds } });
    summary.deletedLegacyJobTypes = deleteResult.deletedCount || 0;
  }

  return summary;
}

async function main() {
  await mongoose.connect(MONGO_URI);
  const db = mongoose.connection.db;

  if (!db) {
    throw new Error('Mongo database connection is not available');
  }

  console.log('Connected to MongoDB');

  const collections = await resolveCollections(db);
  console.log('Resolved collections:', collections);

  const allJobTypes = (await db
    .collection(collections.jobTypes)
    .find({})
    .sort({ createdAt: -1 })
    .toArray()) as unknown as JobTypeDoc[];

  const { mappings, legacyTopFour, unmapped, ignoredLegacy } = buildMappings(allJobTypes);

  if (!legacyTopFour.length) {
    console.log('No slugless job types found. Nothing to migrate.');
    await mongoose.disconnect();
    return;
  }

  console.log(`Found ${legacyTopFour.length} slugless job type(s) in the top four by createdAt desc.`);

  if (ignoredLegacy.length) {
    console.log(
      `Note: ${ignoredLegacy.length} additional slugless job type(s) exist outside top four and were not selected.`,
    );
  }

  if (!mappings.length) {
    throw new Error('No valid mappings could be produced from legacy to seeded categories.');
  }

  if (unmapped.length) {
    console.error('Unmapped legacy job types found (title match against seeded categories failed):');
    unmapped.forEach((jt) => {
      console.error(`- ${jt._id.toString()} | ${jt.title || '(no title)'}`);
    });
    throw new Error('Migration aborted because some legacy categories could not be mapped.');
  }

  console.log('Category replacement plan:');
  mappings.forEach((m) => {
    console.log(
      `- ${m.old.title || '(no title)'} [${m.old._id.toString()}] -> ${m.next.title || '(no title)'} [${m.next._id.toString()}]${m.reason ? ` (${m.reason})` : ''}`,
    );
  });

  const affected = await countAffectedDocs(db, collections, mappings);
  console.log('Affected document counts (pre-migration):', affected);

  if (!APPLY) {
    console.log('Dry run complete. Re-run with --apply to execute updates.');
    await mongoose.disconnect();
    return;
  }

  const summary = await applyMappings(db, collections, mappings);
  console.log('Migration applied. Modification summary:', summary);

  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error('Trade category migration failed:', err);
  await mongoose.disconnect();
  process.exit(1);
});
