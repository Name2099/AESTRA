const mongoose = require("mongoose");

const commentSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    text: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
  },
  {
    timestamps: true,
  }
);

const imageSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },

    filename: {
      type: String,
      required: true,
    },

    imageUrl: {
      type: String,
      required: true,
    },

    publicId: {
      type: String,
      default: "",
    },

    storage: {
  type: String,
  enum: ["local", "cloudinary"],
  default: "local",
},

mediaType: {
  type: String,
  enum: ["image", "video"],
  default: "image",
},

thumbnailUrl: {
  type: String,
  default: "",
},

duration: {
  type: Number,
  default: 0,
  min: 0,
},
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    likes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    comments: {
      type: [commentSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

// PERFORMANCE INDEXES

// Faster gallery loading
imageSchema.index({ createdAt: -1 });

// Faster creator profile and following feed
imageSchema.index({ uploadedBy: 1, createdAt: -1 });

// Faster image and video filtering
imageSchema.index({ mediaType: 1, createdAt: -1 });

module.exports = mongoose.model("Image", imageSchema);