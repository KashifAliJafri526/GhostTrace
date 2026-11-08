
import dotenv from "dotenv";
import mongoose from "mongoose";

dotenv.config();

const migrateProjects = async () => {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    throw new Error("MONGODB_URI is missing from .env");
  }

  await mongoose.connect(mongoUri);

  console.log("Connected to MongoDB.");

  // Your GhostTrace account
  const userId = new mongoose.Types.ObjectId(
    "6af00ce9b1e65b71de2ef692"
  );

  const users = mongoose.connection.collection("users");
  const projects = mongoose.connection.collection("projects");
  const logs = mongoose.connection.collection("logs");
  const errorGroups = mongoose.connection.collection("errorgroups");

  // Verify that the account exists.
  const user = await users.findOne({ _id: userId });

  if (!user) {
    throw new Error("GhostTrace user account was not found.");
  }

  console.log(`Account verified: ${user.email}`);

  // Preserve the earlier log migration.
  const projectId = new mongoose.Types.ObjectId(
    "6aef424bbdc90ecc58c0e721"
  );

  const project = await projects.findOne({ _id: projectId });

  if (!project) {
    throw new Error("Payment Service project was not found.");
  }

  // Assign ownership to existing projects without an owner.
  const ownerResult = await projects.updateMany(
    {
      $or: [
        { owner: { $exists: false } },
        { owner: null },
      ],
    },
    {
      $set: { owner: userId },
    }
  );

  // Assign existing logs without a project to Payment Service.
  const logResult = await logs.updateMany(
    { projectId: { $exists: false } },
    { $set: { projectId } }
  );

  // Assign existing error groups without a project.
  const errorResult = await errorGroups.updateMany(
    { projectId: { $exists: false } },
    { $set: { projectId } }
  );

  // Remove the old globally unique fingerprint index if present.
  const indexes = await errorGroups.listIndexes().toArray();

  const oldFingerprintIndex = indexes.find(
    (index) =>
      index.key?.fingerprint === 1 &&
      Object.keys(index.key).length === 1 &&
      index.unique === true
  );

  if (oldFingerprintIndex?.name) {
    await errorGroups.dropIndex(oldFingerprintIndex.name);
    console.log("Removed old global fingerprint index.");
  }

  // Ensure project-specific fingerprint uniqueness.
  await errorGroups.createIndex(
    { projectId: 1, fingerprint: 1 },
    { unique: true }
  );

  console.log("\nMigration completed successfully.");
  console.log(`Projects assigned to your account: ${ownerResult.modifiedCount}`);
  console.log(`Existing logs updated: ${logResult.modifiedCount}`);
  console.log(`Existing error groups updated: ${errorResult.modifiedCount}`);
};

migrateProjects()
  .catch((error) => {
    console.error("Project migration failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
