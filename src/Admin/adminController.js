import { User, Driver, Ride, Payment, Subscription } from "../User/index.js";
import { Op } from "sequelize";

/* ================================
   DASHBOARD STATS
================================ */
export const getDashboardStats = async (req, res) => {
  try {
    const [
      totalUsers,
      totalDrivers,
      activeDrivers,
      totalRides,
      completedRides,
      totalRevenue,
    ] = await Promise.all([
      User.count(),
      Driver.count(),
      Driver.count({ where: { is_available: true } }),
      Ride.count(),
      Ride.count({ where: { status: "completed" } }),
      Payment.sum("amount", { where: { status: "success" } }),
    ]);

    res.json({
      totalUsers,
      totalDrivers,
      activeDrivers,
      totalRides,
      completedRides,
      totalRevenue: totalRevenue || 0,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

/* ================================
   USER MANAGEMENT
================================ */
export const getAllUsers = async (req, res) => {
  try {
    const users = await User.findAll({
      attributes: [
        "id",
        "full_name",
        "phone_number",
        "email",
        "role",
        "is_active",
        "created_at",
      ],
      order: [["created_at", "DESC"]],
    });

    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const toggleUserStatus = async (req, res) => {
  try {
    const user = await User.findByPk(req.params.userId);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    await user.update({ is_active: !user.is_active });

    res.json({
      message: "User status updated",
      is_active: user.is_active,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

/* ================================
   DRIVER VERIFICATION
================================ */
export const getPendingDrivers = async (req, res) => {
  try {
    const drivers = await Driver.findAll({
      where: { verification_status: "pending" },
      include: [
        {
          model: User,
          attributes: ["full_name", "phone_number", "email"],
        },
      ],
      order: [["id", "DESC"]],
    });

    res.json(drivers);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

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
   RIDE MONITORING
================================ */
export const getAllRides = async (req, res) => {
  try {
    const rides = await Ride.findAll({
      include: [
        {
          model: User,
          as: "passenger",
          attributes: ["full_name", "phone_number"],
        },
        {
          model: Driver,
        },
      ],
      order: [["created_at", "DESC"]],
    });

    res.json(rides);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const getRideById = async (req, res) => {
  try {
    const ride = await Ride.findByPk(req.params.rideId, {
      include: [{ model: User, as: "passenger" }, { model: Driver }],
    });

    if (!ride) {
      return res.status(404).json({ message: "Ride not found" });
    }

    res.json(ride);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

/* ================================
   PAYMENTS
================================ */
export const getAllPayments = async (req, res) => {
  try {
    const payments = await Payment.findAll({
      where: { status: "success" },
      order: [["created_at", "DESC"]],
    });

    res.json(payments);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

/* ================================
   SUBSCRIPTIONS
================================ */
export const getAllSubscriptions = async (req, res) => {
  try {
    const subs = await Subscription.findAll({
      order: [["created_at", "DESC"]],
    });

    res.json(subs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

/* ================================
   ANALYTICS
================================ */
export const getRideAnalytics = async (req, res) => {
  try {
    const completed = await Ride.count({
      where: { status: "completed" },
    });

    const cancelled = await Ride.count({
      where: { status: "cancelled" },
    });

    res.json({
      completed,
      cancelled,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
