const db = require("../config/database");
const authService = require("../services/authService");

const authenticate = async (req, res, next) => {
  try {
    const token = req.header("Authorization")?.replace("Bearer ", "");
    if (!token) {
      return res.status(401).json({ status: "error", message: "Access denied. No token provided." });
    }

    const decoded = authService.verifyToken(token);

    const user = await db.query("SELECT id, phone_number, role, is_active FROM users WHERE id = $1", [decoded.userId]);

    if (!user.rows.length || !user.rows[0].is_active) {
      return res.status(401).json({ status: "error", message: "User not found or inactive" });
    }

    req.user = {
      userId: user.rows[0].id,
      phoneNumber: user.rows[0].phone_number,
      role: user.rows[0].role,
    };

    next();
  } catch (error) {
    res.status(401).json({ status: "error", message: "Invalid or expired token" });
  }
};

const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ status: "error", message: "You do not have permission to perform this action" });
  }
  next();
};

const isDriver = async (req, res, next) => {
  try {
    const driver = await db.query(
      "SELECT * FROM drivers WHERE user_id = $1 AND verification_status = $2",
      [req.user.userId, "verified"]
    );

    if (!driver.rows.length) {
      return res.status(403).json({ status: "error", message: "Driver not verified or not found" });
    }

    req.driver = driver.rows[0];
    next();
  } catch (error) {
    next(error);
  }
};

const hasActiveSubscription = async (req, res, next) => {
  try {
    const subscription = await db.query(
      "SELECT * FROM user_subscriptions WHERE user_id = $1 AND status = 'active' AND end_date > NOW()",
      [req.user.userId]
    );

    if (!subscription.rows.length) {
      return res.status(402).json({ status: "error", message: "Active subscription required" });
    }

    req.subscription = subscription.rows[0];
    next();
  } catch (error) {
    next(error);
  }
};

module.exports = { authenticate, authorize, isDriver, hasActiveSubscription };
