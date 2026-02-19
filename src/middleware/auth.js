import db from "../config/database.js";
import {
  verifyToken
} from "../Authentication/authService.js";

export const authenticate = async (req, res, next) => {
  try {
    const token = req.header("Authorization")?.replace("Bearer ", "");
    if (!token) {
      return res.status(401).json({ status: "error", message: "Access denied. No token provided." });
    }

    const decoded = verifyToken(token);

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

export const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ status: "error", message: "You do not have permission to perform this action" });
  }
  next();
};






