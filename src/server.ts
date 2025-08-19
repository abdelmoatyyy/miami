import app from "./app.js";
import { config } from "./config/index.js";
import { connectDatabase } from "./config/database.js";
import { JobScheduler } from "./utils/scheduler.js";
import logger from "./config/logger.js";

// Handle uncaught exceptions
process.on("uncaughtException", (err: Error) => {
  logger.error("Uncaught Exception:", err);
  gracefulShutdown("UNCAUGHT_EXCEPTION");
});

// Handle unhandled promise rejections
process.on("unhandledRejection", (err: Error) => {
  logger.error("Unhandled Promise Rejection:", err);
  gracefulShutdown("UNHANDLED_REJECTION");
});

// Graceful shutdown
const gracefulShutdown = (signal: string) => {
  logger.info(`Received ${signal}. Starting graceful shutdown...`);

  // Stop background jobs first
  JobScheduler.stop();

  server.close(() => {
    logger.info("HTTP server closed");
    process.exit(0);
  });

  // Force shutdown after 30 seconds
  setTimeout(() => {
    logger.error(
      "Could not close connections in time, forcefully shutting down"
    );
    process.exit(1);
  }, 30000);
};

process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => gracefulShutdown("SIGINT"));

// Start server
const startServer = async () => {
  try {
    // Connect to database
    await connectDatabase();

    // Start HTTP server
    const server = app.listen(config.port, () => {
      logger.info(`🚀 EventX Studio Backend running on port ${config.port}`);
      logger.info(`📱 Environment: ${config.env}`);
      logger.info(`🌐 Health check: http://localhost:${config.port}/health`);
    });

    // Start background job scheduler
    JobScheduler.start();

    return server;
  } catch (error) {
    logger.fatal("Failed to start server:", error);
    process.exit(1);
  }
};

const server = await startServer();
