// middleware/adminAuth.js
// Ensure this is a function
const adminAuth = (req, res, next) => {
  try {
    // User should already be attached by authenticate middleware
    if (!req.user) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    if (req.user.role !== "admin") {
      return res.status(403).json({ message: "Forbidden: Admins only" });
    }

    next();
  } catch (error) {
    next(error);
  }
};

module.exports = adminAuth;
