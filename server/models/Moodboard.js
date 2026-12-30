
const mongoose = require("mongoose");

const boardImageSchema = new mongoose.Schema(
  {
    imageId: {
      type: String,
      required: true,
    },

    source: {
      type: String,
      enum: ["pixabay", "aestra"],
      required: true,
    },

    savedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const moodboardSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 300,
      default: "",
    },

    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    images: {
      type: [boardImageSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

moodboardSchema.index({ owner: 1 });

module.exports = mongoose.model(
  "Moodboard",
  moodboardSchema
);
