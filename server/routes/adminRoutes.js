const express = require("express");
const mongoose = require("mongoose");

const User = require("../models/User");
const Image = require("../models/Image");
const Moodboard = require("../models/Moodboard");

const authMiddleware = require("../middleware/authMiddleware");
const adminMiddleware = require("../middleware/adminMiddleware");
const Report = require("../models/Report");

const router = express.Router();

// ADMIN PROTECTION
router.use(authMiddleware);
router.use(adminMiddleware);

// DASHBOARD STATISTICS
router.get("/stats", async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const totalImages = await Image.countDocuments();
    const totalVideos = await Image.countDocuments({
  mediaType: "video",
});

const totalPhotos = totalImages - totalVideos;
    const totalMoodboards = await Moodboard.countDocuments();

    const suspendedUsers = await User.countDocuments({
      isSuspended: true,
    });

    const images = await Image.find()
      .select("likes comments");

    let totalLikes = 0;
    let totalComments = 0;

    images.forEach((image) => {
      totalLikes += image.likes?.length || 0;
      totalComments += image.comments?.length || 0;
    });

    res.json({
  totalUsers,
  totalImages,
  totalVideos,
  totalPhotos,
  totalMoodboards,
  totalLikes,
  totalComments,
  suspendedUsers,
});

  } catch (error) {
    res.status(500).json({
      message: "Unable to load dashboard statistics.",
    });
  }
});

// GET ALL USERS
router.get("/users", async (req, res) => {
  try {
    const users = await User.find()
      .select("name email role isSuspended createdAt")
      .sort({ createdAt: -1 });

    res.json({ users });

  } catch (error) {
    res.status(500).json({
      message: "Unable to load users.",
    });
  }
});

// GET ALL UPLOADED CREATIONS
router.get("/images", async (req, res) => {
  try {
    const images = await Image.find()
      .select("title imageUrl uploadedBy createdAt mediaType thumbnailUrl duration")
      .populate("uploadedBy", "name")
      .sort({ createdAt: -1 });

    res.json({ images });

  } catch (error) {
    res.status(500).json({
      message: "Unable to load creations.",
    });
  }
});

// SUSPEND OR REACTIVATE USER
router.patch("/users/:id/status", async (req, res) => {
  try {
    const { id } = req.params;
    const { isSuspended } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid user ID.",
      });
    }

    if (typeof isSuspended !== "boolean") {
      return res.status(400).json({
        message: "Invalid account status.",
      });
    }

    if (String(req.user._id) === id.toLowerCase()) {
      return res.status(400).json({
        message: "You cannot suspend your own account.",
      });
    }

    const user = await User.findOneAndUpdate(
      {
        _id: id,
        role: { $ne: "admin" },
      },
      {
        $set: { isSuspended },
      },
      {
        new: true,
        runValidators: true,
      }
    ).select("name email role isSuspended createdAt");

    if (!user) {
      return res.status(404).json({
        message: "User not found or protected administrator.",
      });
    }

    res.json({
      message: isSuspended
        ? "User suspended successfully."
        : "User reactivated successfully.",
      user,
    });

  } catch (error) {
    res.status(500).json({
      message: "Unable to update account status.",
    });
  }
});

// GET ALL CONTENT REPORTS
router.get("/reports", async (req, res) => {
  try {
    const reports = await Report.find()
      .populate(
        "image",
        "title imageUrl uploadedBy mediaType thumbnailUrl duration"
      )
      .populate("reportedBy", "name email")
      .sort({ createdAt: -1 });

    res.status(200).json({ reports });

  } catch (error) {
    res.status(500).json({
      message: "Unable to load reports.",
    });
  }
});

router.patch("/reports/:id/reject", async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid report ID"
            });
        }

        const report = await Report.findOneAndUpdate(
            { _id: id, status: "pending" },
            { status: "rejected" },
            { new: true }
        );

        if (!report) {
            return res.status(404).json({
                message: "Pending report not found"
            });
        }

        res.status(200).json({
            message: "Report rejected successfully",
            report
        });

    } catch (error) {
        res.status(500).json({
            message: "Unable to reject report"
        });
    }
});

module.exports = router;