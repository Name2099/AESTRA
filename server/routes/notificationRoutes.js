
const express = require("express");
const Notification = require("../models/Notification");
const authMiddleware = require("../middleware/authMiddleware");
const { fail, validId } = require("../routeHelpers");

const router = express.Router();

// All notification routes require login
router.use(authMiddleware);

function unreadFor(recipient) {
  return { recipient, isRead: false };
}

// GET ALL RECENT NOTIFICATIONS

router.get("/", async (req, res) => {
  try {
    const notifications = await Notification.find({
      recipient: req.user._id,
    })
      .populate("sender", "name avatar")
      .sort({ createdAt: -1 })
      .limit(50);

    const unreadCount = await Notification.countDocuments(unreadFor(req.user._id));
    res.json({ notifications, unreadCount });
  } catch (error) {
    console.error(error.message);

    fail(res, 500, "Unable to load notifications.");
  }
});

// GET UNREAD NOTIFICATION COUNT

router.get("/unread-count", async (req, res) => {
  try {
    const unreadCount = await Notification.countDocuments(unreadFor(req.user._id));

    res.json({ unreadCount });
  } catch {
    fail(res, 500, "Unable to count notifications.");
  }
});

// MARK ALL NOTIFICATIONS AS READ

router.patch("/read-all", async (req, res) => {
  try {
    await Notification.updateMany(
      unreadFor(req.user._id),
      { $set: { isRead: true } }
    );

    res.json({
      message: "All notifications marked as read.",
    });
  } catch {
    fail(res, 500, "Unable to update notifications.");
  }
});

// MARK ONE NOTIFICATION AS READ

router.patch("/:id/read", async (req, res) => {
  try {
    const { id } = req.params;

    if (!validId(id)) return fail(res, 400, "Invalid notification ID.");

    // Match both IDs so another user cannot mark this notification as read.
    const notification = await Notification.findOneAndUpdate(
      { _id: id, recipient: req.user._id },
      { $set: { isRead: true } },
      { new: true }
    );

    if (!notification) return fail(res, 404, "Notification not found.");

    res.json({
      message: "Notification marked as read.",
      notification,
    });
  } catch {
    fail(res, 500, "Unable to update notification.");
  }
});

module.exports = router;
