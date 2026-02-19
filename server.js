import dotenv from "dotenv";
import app from "./src/app.js";
import { createServer } from "http";
import { initSocket } from "./src/websocket/socketServer.js";
import { logger } from "./src/utils/logger.js";
import sequelize from "./src/config/database.js";

dotenv.config();

const PORT = process.env.PORT || 3000;

(async () => {
  try {
    // ✅ DB CONNECTION (Sequelize)
    await sequelize.authenticate();
    logger.info("✅ Database connected successfully");

    // Optional (only if you want auto table sync)
    // await sequelize.sync();
    // logger.info("✅ Models synchronized");

    const server = createServer(app);
    initSocket(server);

    server.listen(PORT, () => {
      logger.info(`🚀 Server running on port ${PORT}`);
      logger.info(`🌍 Environment: ${process.env.NODE_ENV}`);
    });

  } catch (error) {
    logger.error("❌ Failed to start server", error);
    process.exit(1);
  }
})();
