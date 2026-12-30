
const express = require("express");
const fs = require("node:fs/promises");
const path = require("node:path");

const authMiddleware = require("../middleware/authMiddleware");
const { fail, validId } = require("../routeHelpers");
const upload = require("../middleware/uploadMiddleware");
const Image = require("../models/Image");
const Notification = require("../models/Notification");
const Report = require("../models/Report");
const User = require("../models/User");
const Moodboard = require("../models/Moodboard");
const cloudinary = require("../config/cloudinary");

const router = express.Router();
const UPLOAD_DIR = path.resolve(__dirname, "../uploads");

const ALLOWED_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "video/mp4": "mp4",
  "video/webm": "webm",
};

function validateDetails(body) {
  const title =
    typeof body?.title === "string"
      ? body.title.trim()
      : "";

  const description =
    typeof body?.description === "string"
      ? body.description.trim()
      : "";

  if (!title || title.length > 100)
    return { error: "Image title must be 1–100 characters." };

  if (description.length > 1000)
    return { error: "Description must not exceed 1000 characters." };

  return { title, description };
}

async function removeFile(filePath) {
  if (!filePath) return true;

  try {
    await fs.unlink(filePath);
    return true;
  } catch (error) {
    if (error.code === "ENOENT") return true;

    console.error("File cleanup failed:", error.message);
    return false;
  }
}

// CREATE NOTIFICATION

async function createNotification(
  recipient,
  sender,
  type,
  image,
  message
) {
  // Do not send notifications to yourself
  if (String(recipient) === String(sender)) return;

  try {
    if (type === "like") {
      await Notification.updateOne(
        { recipient, sender, type, image },
        { $setOnInsert: { message, likeKey: `${recipient}:${sender}:${image}` } },
        { upsert: true, timestamps: { updatedAt: false } }
      );
      return;
    }

    await Notification.create({
      recipient,
      sender,
      type,
      image,
      message,
    });
  } catch (error) {
    if (type === "like" && error.code === 11000 && error.keyPattern?.likeKey) return;
    console.error("Notification error:", error.message);
  }
}

// PUBLIC ROUTES

// GET ALL CREATOR IMAGES

router.get("/", async (req, res) => {
  try {
    const images = await Image.find()
      .select(
        "title description imageUrl filename uploadedBy " +
        "mediaType thumbnailUrl duration createdAt " +
        "width height likes comments"
      )
      .sort({ createdAt: -1 })
      .limit(50)
      .populate("uploadedBy", "name")
      .lean()
      .maxTimeMS(10000);

    res.json({ images });

  } catch (error) {
    console.error("Load creations failed:", error.message);

    fail(res, 500, "Unable to load creator images.");
  }
});

// GET SINGLE IMAGE

router.get("/:id", async (req, res) => {
  try {
    if (!validId(req.params.id))
      return fail(res, 400, "Invalid image ID.");

    const image = await Image.findById(req.params.id)
      .populate("uploadedBy", "name")
      .populate("comments.user", "name avatar");

    if (!image)
      return fail(res, 404, "Image not found.");

    res.json({ image });
  } catch {
    fail(res, 500, "Unable to load creator image.");
  }
});

// PRIVATE ROUTES

router.use(authMiddleware);

// UPLOAD IMAGE

router.post("/", (req, res) => {
  upload.single("image")(req, res, async (uploadError) => {
    if (uploadError) {
      await removeFile(req.file?.path);

      return fail(
        res,
        400,
        uploadError.message || "Upload failed."
      );
    }

    if (!req.file) {
      return fail(res, 400, "Please select an image.");
    }

    let uploadedImage;
    let imageSaved = false;

    try {
      const { title, description, error } =
        validateDetails(req.body);

      if (error) {
        return fail(res, 400, error);
      }

      // Verify actual image content

      const { fileTypeFromFile } = await import("file-type");

      const detected = await fileTypeFromFile(req.file.path);

      const extension = ALLOWED_TYPES[detected?.mime];

      if (
        !extension ||
        detected.mime !== req.file.mimetype ||
        path.extname(req.file.filename).toLowerCase() !==
          `.${extension}`
      ) {
        return fail(
          res,
          400,
          "Invalid file. Use JPG, PNG, WEBP, MP4 or WEBM."
        );
      }
      const mediaType = detected.mime.startsWith("video/")
  ? "video"
  : "image";

if (
  mediaType === "image" &&
  req.file.size > 10 * 1024 * 1024
) {
  return fail(res, 400, "Images must not exceed 10 MB.");
}

      // Upload image to Cloudinary

      uploadedImage = await cloudinary.uploader.upload(
  req.file.path,
  {
    folder: "aestra",
    resource_type: mediaType,
    unique_filename: true,
    overwrite: false,
  }
);

if (
  mediaType === "video" &&
  (
    !Number.isFinite(uploadedImage.duration) ||
    uploadedImage.duration > 30
  )
) {
  await cloudinary.uploader.destroy(
    uploadedImage.public_id,
    { resource_type: "video" }
  );

  return fail(
    res,
    400,
    "Videos must not exceed 30 seconds."
  );
}

      // Save image information in MongoDB

      const image = await Image.create({
  title,
  description,
  filename: req.file.filename,
  imageUrl: uploadedImage.secure_url,
  publicId: uploadedImage.public_id,
  storage: "cloudinary",
  mediaType,

  thumbnailUrl:
    mediaType === "video"
      ? cloudinary.url(uploadedImage.public_id, {
          resource_type: "video",
          format: "jpg",
          secure: true,
          transformation: [
            { start_offset: "0" }
          ],
        })
      : uploadedImage.secure_url,

  duration:
    mediaType === "video"
      ? uploadedImage.duration
      : 0,

  uploadedBy: req.user._id,
});

      imageSaved = true;

      res.status(201).json({
        message: "Image published successfully!",
        image,
      });

    } catch (error) {

      // Remove cloud image if database saving fails

      if (uploadedImage?.public_id && !imageSaved) {
        try {
          await cloudinary.uploader.destroy(
  uploadedImage.public_id,
  {
    resource_type:
      uploadedImage.resource_type === "video"
        ? "video"
        : "image",
  }
);
        } catch (cleanupError) {
          console.error(
            "Cloudinary cleanup failed:",
            cleanupError.message
          );
        }
      }

      console.error("Upload failed:", error.message);

      fail(res, 500, "Unable to publish your image.");

    } finally {

      // Remove temporary local file

      await removeFile(req.file.path);
    }
  });
});

// EDIT IMAGE

async function updateImage(req, res) {
  try {
    if (!validId(req.params.id))
      return fail(res, 400, "Invalid image ID.");

    const { title, description, error } =
      validateDetails(req.body);

    if (error) return fail(res, 400, error);

    const image = await Image.findOneAndUpdate(
      {
        _id: req.params.id,
        uploadedBy: req.user._id,
      },
      { $set: { title, description } },
      { new: true, runValidators: true }
    ).populate("uploadedBy", "name");

    if (!image)
      return fail(
        res,
        404,
        "Image not found or access denied."
      );

    res.json({
      message: "Image updated successfully!",
      image,
    });
  } catch (error) {
    console.error("Update failed:", error.message);
    fail(res, 500, "Unable to update image.");
  }
}

router.put("/:id", updateImage);
router.patch("/:id", updateImage);

// DELETE IMAGE

router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!validId(id))
      return fail(res, 400, "Invalid image ID.");

    // Only owner or admin can delete

    const filter = { _id: id };

    if (req.user.role !== "admin") {
      filter.uploadedBy = req.user._id;
    }

    const image = await Image.findOne(filter);
    const reason =
  typeof req.body?.reason === "string"
    ? req.body.reason.trim()
    : "";

if (req.user.role === "admin" && reason.length > 300) {
  return fail(
    res,
    400,
    "Removal reason must not exceed 300 characters."
  );
}

    if (!image)
      return fail(
        res,
        404,
        "Image not found or access denied."
      );

    // Validate local filename

    if (
      image.storage !== "cloudinary" &&
      (
        typeof image.filename !== "string" ||
        !/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/i.test(
          image.filename
        )
      )
    ) {
      return fail(res, 500, "Invalid stored filename.");
    }

    // Validate Cloudinary public ID

    if (
      image.storage === "cloudinary" &&
      !image.publicId
    ) {
      return fail(res, 500, "Missing Cloudinary public ID.");
    }

    // Delete image from MongoDB

    const deleted = await Image.findOneAndDelete(filter);

    if (!deleted)
      return fail(res, 404, "Image not found.");

    // Notify creator when an admin removes their creation

let notificationPending = false;

const isAdminRemoval =
  req.user.role === "admin" &&
  String(deleted.uploadedBy) !== String(req.user._id);

if (isAdminRemoval) {
  const mediaLabel =
    deleted.mediaType === "video" ? "video" : "image";

  try {
    await Notification.create({
      recipient: deleted.uploadedBy,
      sender: req.user._id,
      type: "moderation",
      image: null,
      message:
        `Your ${mediaLabel} "${deleted.title}" ` +
        `has been removed by an administrator. ` +
        `Reason: ${reason || "Content moderation review."}`,
      isRead: false,
    });
  } catch (error) {
    notificationPending = true;

    console.error(
      "Moderation notification failed:",
      error.message
    );
  }
}

    // Clean up related records

    const reference = {
      imageId: id.toLowerCase(),
      source: "aestra",
    };

    const results = await Promise.allSettled([
      Notification.deleteMany({ image: id }),

      Report.updateMany(
        { image: id, status: "pending" },
        { $set: { status: "resolved" } }
      ),

      User.updateMany(
        {},
        { $pull: { savedImages: reference } }
      ),

      Moodboard.updateMany(
        {},
        { $pull: { images: reference } }
      ),
    ]);

    const databaseCleanupPending = results.some(
      (result) => result.status === "rejected"
    );

    results.forEach((result) => {
      if (result.status === "rejected") {
        console.error("Cleanup failed:", result.reason);
      }
    });

    // Delete image from Cloudinary or local storage

    let removed = false;

    if (image.storage === "cloudinary") {
      try {
        const result = await cloudinary.uploader.destroy(
          image.publicId,
          {
           resource_type:
  image.mediaType === "video"
    ? "video"
    : "image",

invalidate: true,
          }
        );

        removed =
          result.result === "ok" ||
          result.result === "not found";

      } catch (error) {
        console.error(
          "Cloudinary deletion failed:",
          error.message
        );
      }

    } else {
      removed = await removeFile(
        path.join(UPLOAD_DIR, image.filename)
      );
    }

    const cleanupPending =
  !removed ||
  databaseCleanupPending ||
  notificationPending;

   res.json({
  message: cleanupPending
    ? "Creation removed. Some follow-up operations failed."
    : "Creation deleted successfully!",
  cleanupPending,
  notificationPending,
  id,
});

  } catch (error) {
    console.error("Deletion failed:", error.message);

    fail(res, 500, "Unable to delete image.");
  }
});
// LIKE AND UNLIKE IMAGE

async function updateLike(req, res) {
  try {
    const { id } = req.params;

    if (!validId(id))
      return fail(res, 400, "Invalid image ID.");

    const liked = req.method === "POST";
    const userId = req.user._id;

    let image;

    if (liked) {
      // Only update if user has not already liked

      image = await Image.findOneAndUpdate(
        {
          _id: id,
          likes: { $ne: userId },
        },
        {
          $addToSet: { likes: userId },
        },
        { new: true }
      ).select("likes uploadedBy");

      if (image) {
        // Send notification for a new like

        await createNotification(
          image.uploadedBy,
          userId,
          "like",
          image._id,
          "liked your image."
        );
      } else {
        // Already liked or image does not exist

        image = await Image.findById(id)
          .select("likes uploadedBy");
      }
    } else {
      // Unlike image

      image = await Image.findByIdAndUpdate(
        id,
        {
          $pull: { likes: userId },
        },
        { new: true }
      ).select("likes uploadedBy");
    }

    if (!image)
      return fail(res, 404, "Image not found.");

    res.json({
      message: liked ? "Image liked!" : "Image unliked!",
      liked: image.likes.some(
        (like) => String(like) === String(userId)
      ),
      likes: image.likes.length,
    });
  } catch (error) {
    console.error("Like error:", error.message);
    fail(res, 500, "Unable to update like.");
  }
}

router.post("/:id/like", updateLike);
router.delete("/:id/like", updateLike);

// ADD COMMENT

router.post("/:id/comments", async (req, res) => {
  try {
    const { id } = req.params;

    if (!validId(id))
      return fail(res, 400, "Invalid image ID.");

    const text =
      typeof req.body?.text === "string"
        ? req.body.text.trim()
        : "";

    if (!text || text.length > 500)
      return fail(
        res,
        400,
        "Comment must be 1–500 characters."
      );

    const image = await Image.findByIdAndUpdate(
      id,
      {
        $push: {
          comments: {
            user: req.user._id,
            text,
          },
        },
      },
      { new: true, runValidators: true }
    ).populate("comments.user", "name avatar");

    if (!image)
      return fail(res, 404, "Image not found.");

    // Send comment notification

    await createNotification(
      image.uploadedBy,
      req.user._id,
      "comment",
      image._id,
      "commented on your image."
    );

    res.status(201).json({
      message: "Comment added successfully!",
      comments: image.comments,
    });
  } catch (error) {
    console.error("Comment error:", error.message);
    fail(res, 500, "Unable to add comment.");
  }
});

// DELETE COMMENT

router.delete(
  "/:id/comments/:commentId",
  async (req, res) => {
    try {
      const { id, commentId } = req.params;

      if (!validId(id) || !validId(commentId))
        return fail(res, 400, "Invalid ID.");

      const image = await Image.findOneAndUpdate(
        {
          _id: id,
          comments: {
            $elemMatch: {
              _id: commentId,
              user: req.user._id,
            },
          },
        },
        {
          $pull: {
            comments: {
              _id: commentId,
              user: req.user._id,
            },
          },
        },
        { new: true }
      ).populate("comments.user", "name avatar");

      if (!image)
        return fail(
          res,
          404,
          "Comment not found or access denied."
        );

      res.json({
        message: "Comment deleted successfully!",
        comments: image.comments,
      });
    } catch (error) {
      console.error(
        "Comment deletion error:",
        error.message
      );

      fail(res, 500, "Unable to delete comment.");
    }
  }
);

module.exports = router;
