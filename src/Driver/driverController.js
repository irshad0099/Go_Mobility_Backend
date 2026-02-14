import { Driver, User } from "../User/index.js";
import { redisClient } from "../config/redis.js";
import sequelize from "../config/database.js";

/* ================================
   Create / Register Driver Profile
================================ */
export const createDriverProfile = async (req, res) => {
  try {
    const userId = req.user.id;

    const existing = await Driver.findOne({ where: { user_id: userId } });
    if (existing) {
      return res
        .status(400)
        .json({ message: "Driver profile already exists" });
    }

    const driver = await Driver.create({
      user_id: userId,
      license_number: req.body.license_number,
      vehicle_type: req.body.vehicle_type,
      vehicle_number: req.body.vehicle_number,
      vehicle_model: req.body.vehicle_model,
      vehicle_color: req.body.vehicle_color,
      is_available: false,
      verification_status: "pending",
    });

    res.status(201).json({
      message: "Driver profile created",
      driver,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

/* ================================
   Update Driver Availability + Location
================================ */
export const updateAvailability = async (req, res) => {
  try {
    const { is_available, lat, lng } = req.body;

    const driver = await Driver.findOne({
      where: { user_id: req.user.id },
    });

    if (!driver) {
      return res.status(404).json({ message: "Driver not found" });
    }

    await driver.update({
      is_available,
      current_location:
        lat && lng
          ? { type: "Point", coordinates: [lng, lat] }
          : driver.current_location,
    });

    // Update driver location in Redis
    if (lat && lng) {
      const key = `driver:${driver.id}:location`;
      const value = JSON.stringify({ lat, lng, timestamp: Date.now() });

      await redisClient.setEx(key, 60, value); // expire in 60 seconds

      // Add to sorted set for nearby driver queries
      await redisClient.zAdd("drivers:locations", {
        score: Date.now(),
        value: driver.id.toString(),
      });
    }

    res.json({
      message: "Availability updated",
      is_available: driver.is_available,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

/* ================================
   Get Driver Profile
================================ */
export const getDriverProfile = async (req, res) => {
  try {
    const driver = await Driver.findOne({
      where: { user_id: req.user.id },
      include: [
        {
          model: User,
          attributes: ["full_name", "phone_number", "email"],
        },
      ],
    });

    if (!driver) {
      return res.status(404).json({ message: "Driver not found" });
    }

    res.json(driver);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

/* ================================
   Admin – Verify / Reject Driver
================================ */
export const verifyDriver = async (req, res) => {
  try {
    const { status } = req.body; // verified | rejected

    if (!["verified", "rejected"].includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const driver = await Driver.findByPk(req.params.driverId);
    if (!driver) {
      return res.status(404).json({ message: "Driver not found" });
    }

    await driver.update({ verification_status: status });

    res.json({
      message: `Driver ${status} successfully`,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

/* ================================
   Admin – Get all pending drivers
================================ */
export const getPendingDrivers = async (req, res) => {
  try {
    const pendingDrivers = await Driver.findAll({
      where: { verification_status: "pending" },
      include: [
        {
          model: User,
          attributes: ["full_name", "email", "phone_number"],
        },
      ],
    });

    res.json(pendingDrivers);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

/* ================================
   Passenger / Admin – Find nearby drivers
================================ */
export const getNearbyDrivers = async (req, res) => {
  try {
    const { lat, lng, radius = 5 } = req.query;

    if (!lat || !lng) {
      return res
        .status(400)
        .json({ message: "Latitude and longitude required" });
    }

    // TODO: Replace with Redis GEO commands for live driver locations
    const drivers = await Driver.findAll({
      where: { is_available: true },
      include: [
        {
          model: User,
          attributes: ["full_name", "phone_number", "email"],
        },
      ],
    });

    res.json(drivers);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
