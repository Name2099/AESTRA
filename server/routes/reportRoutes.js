const express = require("express");
const mongoose = require("mongoose");
const Report = require("../models/Report");
const Image = require("../models/Image");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

// Report an image
router.post("/", authMiddleware, async (req, res) => {
    try {
        const { imageId, reason } = req.body;

        if (!mongoose.isValidObjectId(imageId)) {
            return res.status(400).json({
                message: "Invalid image ID"
            });
        }

        if (
            typeof reason !== "string" ||
            !reason.trim() ||
            reason.trim().length > 300
        ) {
            return res.status(400).json({
                message: "Enter a valid reason"
            });
        }

        const image = await Image.findById(imageId);

        if (!image) {
            return res.status(404).json({
                message: "Image not found"
            });
        }

        const existingReport = await Report.findOne({
            image: imageId,
            reportedBy: req.user._id
        });

        if (existingReport) {
            return res.status(409).json({
                message: "You already reported this image"
            });
        }

        const report = await Report.create({
            image: imageId,
            reportedBy: req.user._id,
            reason: reason.trim()
        });

        res.status(201).json({
            message: "Image reported successfully",
            report
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                message: "You already reported this image"
            });
        }

        res.status(500).json({
            message: "Unable to report image"
        });
    }
});

module.exports = router;