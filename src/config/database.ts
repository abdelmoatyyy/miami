import mongoose from "mongoose";
import { config } from "./index.js";
import pino from "pino";

const logger = pino({ level: config.log.level });

export const connectDatabase = async (): Promise<void> => {
  try {
    await mongoose.connect(config.mongodb.uri);

    // Ensure indexes are synced in development
    if (config.env === "development") {
      await mongoose.syncIndexes();
    }

    logger.info("✅ MongoDB connected successfully");
  } catch (error) {
    logger.error("❌ MongoDB connection failed:", error);
    process.exit(1);
  }
};

export const disconnectDatabase = async (): Promise<void> => {
  try {
    await mongoose.disconnect();
    logger.info("📴 MongoDB disconnected");
  } catch (error) {
    logger.error("❌ MongoDB disconnection failed:", error);
  }
};

// Handle connection events
mongoose.connection.on("error", (error) => {
  logger.error("MongoDB connection error:", error);
});

mongoose.connection.on("disconnected", () => {
  logger.warn("MongoDB disconnected");
});

mongoose.connection.on("reconnected", () => {
  logger.info("MongoDB reconnected");
});
