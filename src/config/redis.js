import redis from "redis";
import logger from "../utils/logger.js";
import "dotenv/config"; // ensure .env is loaded

// Check if UPSTASH_REDIS_URL is set
if (!process.env.UPSTASH_REDIS_URL) {
  throw new Error("UPSTASH_REDIS_URL is not defined in .env");
}

// Create Redis client using Upstash URL
const redisClient = redis.createClient({
  url: process.env.UPSTASH_REDIS_URL,
});

redisClient.on("error", (err) => {
  logger.error("Redis Client Error:", err);
});

redisClient.on("connect", () => {
  logger.info("Successfully connected to Redis");
});

// Connect to Redis asynchronously
(async () => {
  try {
    await redisClient.connect();
    logger.info("Redis connection established!");
  } catch (err) {
    logger.error("Failed to connect to Redis:", err);
  }
})();

/* ================================
   Redis Helper Functions
================================ */

/**
 * Store driver location in Redis
 * @param {string|number} driverId
 * @param {object} location { lat, lng }
 */
export const setDriverLocation = async (driverId, location) => {
  const key = `driver:${driverId}:location`;
  const value = JSON.stringify({
    ...location,
    timestamp: Date.now(),
  });

  // Expire in 60 seconds
  await redisClient.setEx(key, 60, value);

  // Add to sorted set for nearby driver queries
  await redisClient.zAdd("drivers:locations", {
    score: Date.now(),
    value: driverId.toString(),
  });
};

/**
 * Get driver location from Redis
 * @param {string|number} driverId
 * @returns {object|null}
 */
export const getDriverLocation = async (driverId) => {
  const data = await redisClient.get(`driver:${driverId}:location`);
  return data ? JSON.parse(data) : null;
};

/**
 * Get nearby drivers (placeholder)
 * TODO: Use Redis GEO commands (GEOADD, GEORADIUS)
 */
export const getNearbyDrivers = async (
  latitude,
  longitude,
  radius = 5
) => {
  return [];
};

/**
 * Store ride request temporarily
 * @param {string|number} rideId
 * @param {string|number} passengerId
 * @param {object} location { lat, lng }
 */
export const storeRideRequest = async (
  rideId,
  passengerId,
  location
) => {
  const key = `ride:request:${rideId}`;
  const value = JSON.stringify({
    passengerId,
    location,
    timestamp: Date.now(),
  });

  // Expire in 5 minutes
  await redisClient.setEx(key, 300, value);
};

export { redisClient };
