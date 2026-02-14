require("dotenv").config();
const app = require("./src/app");
const { createServer } = require("http");
const { initSocket } = require("./src/websocket/socketServer");
const logger = require("./src/utils/logger");
const connectDB = require("./src/config/dbConnect");

const PORT = process.env.PORT || 3000;

(async () => {
  await connectDB(); // ✅ DB FIRST

  const server = createServer(app);
  initSocket(server);

  server.listen(PORT, () => {
    logger.info(`🚀 Server running on port ${PORT}`);
    logger.info(`🌍 Environment: ${process.env.NODE_ENV}`);
  });
})();
