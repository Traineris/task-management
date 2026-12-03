import app from "./app";
import { env } from "./config/env.config";
import { logger } from "./config/logger";
import mongoose from "mongoose";

const PORT = env.PORT;

const startServer = async () => {
  try {
    await mongoose.connect(env.MONGO_URI);
    logger.info("📦 Database connected successfully");

    const server = app.listen(PORT, () => {
      logger.info(`🚀 Server running in ${env.NODE_ENV} mode on port ${PORT}`);
    });

    // Enterprise Standard: Graceful Shutdown
    let isShuttingDown = false;
    const shutdown = (signal: string) => {
      if (isShuttingDown) return;
      isShuttingDown = true;
      logger.info(`🛑 ${signal} received. Shutting down gracefully...`);

      const forceExit = setTimeout(() => {
        logger.error("⏰ Graceful shutdown timed out, forcing exit");
        process.exit(1);
      }, 10000);
      forceExit.unref();

      server.close(async () => {
        logger.info("💤 HTTP server closed");
        try {
          await mongoose.connection.close();
          logger.info("📦 Database connection closed");
          process.exit(0);
        } catch (err) {
          logger.error("💥 Error closing database connection", err);
          process.exit(1);
        }
      });
    };

    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));
    process.on("unhandledRejection", (reason) => {
      logger.error("💥 Unhandled Rejection:", reason);
    });
    process.on("uncaughtException", (err) => {
      logger.error("💥 Uncaught Exception:", err);
      shutdown("uncaughtException");
    });
  } catch (error) {
    logger.error("💥 Failed to start server", error);
    process.exit(1);
  }
};

startServer();
