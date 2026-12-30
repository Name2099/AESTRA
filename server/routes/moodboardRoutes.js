
const express = require("express");
const Moodboard = require("../models/Moodboard");
const authMiddleware = require("../middleware/authMiddleware");
const { fail, validId, validImage } = require("../routeHelpers");

const router = express.Router();

router.use(authMiddleware);

// GET MY MOODBOARDS

router.get("/", async (req, res) => {
  try {
    const boards = await Moodboard.find({
      owner: req.user._id,
    }).sort({ updatedAt: -1 });

    res.json({ boards });
  } catch (error) {
    console.error(error.message);
    fail(res, 500, "Unable to load moodboards.");
  }
});

// CREATE MOODBOARD

router.post("/", async (req, res) => {
  try {
    const name =
      typeof req.body?.name === "string"
        ? req.body.name.trim()
        : "";

    if (!name || name.length > 50)
      return fail(res, 400, "Board name must be 1–50 characters.");

    const board = await Moodboard.create({
      name,
      owner: req.user._id,
    });

    res.status(201).json({
      message: "Moodboard created!",
      board,
    });
  } catch (error) {
    console.error(error.message);
    fail(res, 500, "Unable to create moodboard.");
  }
});

// GET SINGLE MOODBOARD

router.get("/:id", async (req, res) => {
  try {
    if (!validId(req.params.id))
      return fail(res, 400, "Invalid board ID.");

    const board = await Moodboard.findOne({
      _id: req.params.id,
      owner: req.user._id,
    });

    if (!board)
      return fail(res, 404, "Moodboard not found.");

    res.json({ board });
  } catch (error) {
    console.error(error.message);
    fail(res, 500, "Unable to load moodboard.");
  }
});

// RENAME MOODBOARD

router.patch("/:id", async (req, res) => {
  try {
    if (!validId(req.params.id))
      return fail(res, 400, "Invalid board ID.");

    const name =
      typeof req.body?.name === "string"
        ? req.body.name.trim()
        : "";

    if (!name || name.length > 50)
      return fail(res, 400, "Board name must be 1–50 characters.");

    const board = await Moodboard.findOneAndUpdate(
      {
        _id: req.params.id,
        owner: req.user._id,
      },
      { $set: { name } },
      { new: true, runValidators: true }
    );

    if (!board)
      return fail(res, 404, "Moodboard not found.");

    res.json({
      message: "Moodboard renamed!",
      board,
    });
  } catch (error) {
    console.error(error.message);
    fail(res, 500, "Unable to rename moodboard.");
  }
});

// DELETE MOODBOARD

router.delete("/:id", async (req, res) => {
  try {
    if (!validId(req.params.id))
      return fail(res, 400, "Invalid board ID.");

    const board = await Moodboard.findOneAndDelete({
      _id: req.params.id,
      owner: req.user._id,
    });

    if (!board)
      return fail(res, 404, "Moodboard not found.");

    res.json({
      message: "Moodboard deleted!",
    });
  } catch (error) {
    console.error(error.message);
    fail(res, 500, "Unable to delete moodboard.");
  }
});

// SAVE IMAGE TO MOODBOARD

router.post("/:id/images", async (req, res) => {
  try {
    const { id } = req.params;
    const { imageId, source } = req.body || {};

    if (!validId(id))
      return fail(res, 400, "Invalid board ID.");

    if (!validImage(imageId, source))
      return fail(res, 400, "Invalid image.");

    const board = await Moodboard.findOneAndUpdate(
      {
        _id: id,
        owner: req.user._id,
        images: {
          $not: {
            $elemMatch: { imageId, source },
          },
        },
      },
      {
        $push: {
          images: { imageId, source },
        },
      },
      { new: true, runValidators: true }
    );

    if (!board) {
      const existing = await Moodboard.findOne({
        _id: id,
        owner: req.user._id,
      });

      if (!existing)
        return fail(res, 404, "Moodboard not found.");

      return res.json({
        message: "Image already saved.",
        board: existing,
      });
    }

    res.json({
      message: "Image saved to moodboard!",
      board,
    });
  } catch (error) {
    console.error(error.message);
    fail(res, 500, "Unable to save image.");
  }
});

// REMOVE IMAGE FROM MOODBOARD

router.delete("/:id/images/:source/:imageId", async (req, res) => {
  try {
    const { id, source, imageId } = req.params;

    if (!validId(id))
      return fail(res, 400, "Invalid board ID.");

    if (!validImage(imageId, source))
      return fail(res, 400, "Invalid image.");

    const board = await Moodboard.findOneAndUpdate(
      {
        _id: id,
        owner: req.user._id,
      },
      {
        $pull: {
          images: { imageId, source },
        },
      },
      { new: true }
    );

    if (!board)
      return fail(res, 404, "Moodboard not found.");

    res.json({
      message: "Image removed from moodboard!",
      board,
    });
  } catch (error) {
    console.error(error.message);
    fail(res, 500, "Unable to remove image.");
  }
});

module.exports = router;