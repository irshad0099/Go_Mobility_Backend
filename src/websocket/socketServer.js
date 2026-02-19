import { Server } from "socket.io";
import {
   verifyToken,
   generateToken,
   verifyOTPAndLogin,
   generateAndSendOTP
} from "../Authentication/authService.js";
import * as locationService from "../services/locationService.js";
import {logger} from "../../src/utils/logger.js";
import db from "../config/database.js";

let io;

export const initSocket = (server) => {
  io = new Server(server, {
    cors: {
      origin: process.env.CORS_ORIGIN || "*",
      methods: ["GET", "POST"],
    },
    transports: ["websocket", "polling"],
  });

  // ✅ Authentication middleware
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;

      if (!token) {
        return next(new Error("Authentication error"));
      }

      const decoded = verifyToken(token);

      socket.userId = decoded.userId;
      socket.userRole = decoded.role;

      next();
    } catch (error) {
      next(new Error("Authentication error"));
    }
  });

  io.on("connection", (socket) => {
    logger.info(`Socket connected: ${socket.id}, User: ${socket.userId}`);

    // Join personal room
    socket.join(`user:${socket.userId}`);

    /**
     * Driver location updates
     */
    socket.on("update-location", async (data) => {
      try {
        if (socket.userRole !== "driver") return;

        const { latitude, longitude, accuracy, speed } = data;

        await locationService.updateDriverLocation(socket.userId, {
          latitude,
          longitude,
          accuracy,
          speed,
        });

        const activeRide = await getActiveRideForDriver(socket.userId);

        if (activeRide) {
          io.to(`ride:${activeRide.id}`).emit("driver-location-update", {
            rideId: activeRide.id,
            location: { latitude, longitude },
            timestamp: Date.now(),
          });
        }
      } catch (error) {
        logger.error("Error updating location:", error);
      }
    });

    /**
     * Ride status updates
     */
    socket.on("ride-status-update", async (data) => {
      try {
        const { rideId, status } = data;

        const ride = await getRide(rideId);

        if (
          !ride ||
          (ride.passenger_id !== socket.userId &&
            ride.driver_id !== socket.userId)
        ) {
          return;
        }

        io.to(`ride:${rideId}`).emit("ride-status-changed", {
          rideId,
          status,
          timestamp: Date.now(),
        });
      } catch (error) {
        logger.error("Error updating ride status:", error);
      }
    });

    /**
     * Disconnect
     */
    socket.on("disconnect", () => {
      logger.info(`Socket disconnected: ${socket.id}`);

      if (socket.userRole === "driver") {
        markDriverOffline(socket.userId);
      }
    });
  });

  return io;
};

/**
 * Helpers
 */
export const getActiveRideForDriver = async (userId) => {
  const result = await db.query(
    `SELECT r.* FROM rides r
     JOIN drivers d ON r.driver_id = d.id
     WHERE d.user_id = $1 
       AND r.status IN ('accepted', 'ongoing')
     LIMIT 1`,
    [userId]
  );

  return result.rows[0];
};

export const getRide = async (rideId) => {
  const result = await db.query(
    "SELECT * FROM rides WHERE id = $1",
    [rideId]
  );

  return result.rows[0];
};

export const markDriverOffline = async (userId) => {
  try {
    await db.query(
      "UPDATE drivers SET is_available = false WHERE user_id = $1",
      [userId]
    );
  } catch (error) {
    logger.error("Error marking driver offline:", error);
  }
};

/**
 * Emitters
 */
export const emitToUser = (userId, event, data) => {
  if (io) {
    io.to(`user:${userId}`).emit(event, data);
  }
};

export const emitToRide = (rideId, event, data) => {
  if (io) {
    io.to(`ride:${rideId}`).emit(event, data);
  }
};

export const emitToAllDrivers = (event, data) => {
  if (io) {
    io.emit(event, data);
  }
};

export const getIO = () => io;
