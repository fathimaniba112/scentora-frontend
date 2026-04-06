const jwt = require("jsonwebtoken");

const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "No token, authorization denied" });
  }

  const token = authHeader.split(" ")[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id: decoded.id, role: decoded.role };
    next();
  } catch (error) {
    return res.status(401).json({ message: "Token is invalid" });
  }
};

// Role-based middleware
const requireRole = (roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: "Access denied. Insufficient permissions." });
    }
    next();
  };
};

const requireAdmin = requireRole(["admin"]);
const requireUser = requireRole(["user"]);
const requireDelivery = requireRole(["delivery"]);
const requireAdminOrDelivery = requireRole(["admin", "delivery"]);

module.exports = {
  authMiddleware,
  requireRole,
  requireAdmin,
  requireUser,
  requireDelivery,
  requireAdminOrDelivery
};
