
const express = require("express");
const Image = require("../models/Image");
const User = require("../models/User");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

// TRENDING IMAGES
router.get("/trending", async (req, res) => {
  try {
    const images = await Image.aggregate([
      {
        $addFields: {
          score: {
            $add: [
              { $size: { $ifNull: ["$likes", []] } },
              {
                $multiply: [
                  { $size: { $ifNull: ["$comments", []] } },
                  2
                ]
              }
            ]
          }
        }
      },
      { $sort: { score: -1, createdAt: -1 } },
      { $limit: 30 }
    ]);

    await Image.populate(images, {
      path: "uploadedBy",
      select: "name"
    });

    res.json({ images });
  } catch (error) {
    console.error(error.message);
    res.status(500).json({
      message: "Unable to load trending images."
    });
  }
});

// FOLLOWING FEED
router.get("/following", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .select("following");

    if (!user) {
      return res.status(404).json({
        message: "User not found."
      });
    }

    const images = await Image.find({
      uploadedBy: { $in: user.following }
    })
      .populate("uploadedBy", "name")
      .sort({ createdAt: -1 })
      .limit(30);

    res.json({ images });
  } catch (error) {
    console.error(error.message);
    res.status(500).json({
      message: "Unable to load following feed."
    });
  }
});

module.exports = router;
