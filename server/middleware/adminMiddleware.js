const User = require("../models/User");

async function adminMiddleware(req, res, next) {
  try {
    const user = await User.findById(req.user._id)
      .select("role");

    if (!user || user.role !== "admin") {
      return res.status(403).json({
        message: "Admin access required."
      });
    }

    next();
  } catch (error) {
    res.status(500).json({
      message: "Unable to verify admin access."
    });
  }
}

module.exports = adminMiddleware;