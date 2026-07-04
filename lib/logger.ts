// ─── Logger ─────────────────────────────────────────────
// Structured logging using Pino

import pino from "pino";

const isDev = process.env.NODE_ENV !== "production";

export const logger = pino({
  level: process.env.LOG_LEVEL || (isDev ? "debug" : "info"),
  transport: isDev
    ? {
        target: "pino-pretty",
        options: {
          colorize: true,
          translateTime: "SYS:HH:MM:ss",
          ignore: "pid,hostname",
        },
      }
    : undefined,
});

// Named child loggers for different modules
export const authLogger = logger.child({ module: "auth" });
export const apiLogger = logger.child({ module: "api" });
export const workerLogger = logger.child({ module: "worker" });
export const aiLogger = logger.child({ module: "ai" });
export const socialLogger = logger.child({ module: "social" });
