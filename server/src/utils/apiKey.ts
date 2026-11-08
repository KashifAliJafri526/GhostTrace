
import { randomBytes, createHash } from "node:crypto";

export const generateApiKey = () => {
  // Generate a cryptographically secure random API key.
  const secret = randomBytes(32).toString("hex");

  const apiKey = `gt_live_${secret}`;

  // Store only the SHA-256 hash in the database.
  const apiKeyHash = createHash("sha256")
    .update(apiKey)
    .digest("hex");

  // Keep a short prefix for identifying the key in the dashboard.
  const apiKeyPrefix = apiKey.slice(0, 16);

  return {
    apiKey,
    apiKeyHash,
    apiKeyPrefix,
  };
};

// Hash an incoming API key for database lookup.
export const hashApiKey = (apiKey: string): string => {
  return createHash("sha256")
    .update(apiKey)
    .digest("hex");
};
