// ─── Worker Bootstrap ───────────────────────────────────
// Standalone script to initialize and run all BullMQ workers
// Run with: npx tsx worker.ts

import "dotenv/config";
import { publishWorker } from "./lib/workers/publish.worker";
import { analyticsWorker } from "./lib/workers/analytics.worker";
import { notificationWorker } from "./lib/workers/notification.worker";
// If you implement a report worker, import it here as well

console.log("🚀 Starting Creatacial background workers...");

// Handle graceful shutdown
const shutdown = async () => {
  console.log("\n🛑 Shutting down workers gracefully...");
  
  await Promise.all([
    publishWorker.close(),
    analyticsWorker.close(),
    notificationWorker.close(),
  ]);
  
  console.log("✅ Workers stopped.");
  process.exit(0);
};

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

console.log(`
Worker Status:
- Publish Worker: Active [${publishWorker.name}]
- Analytics Worker: Active [${analyticsWorker.name}]
- Notification Worker: Active [${notificationWorker.name}]

Listening for jobs...
`);
