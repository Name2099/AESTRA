const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    type: {
      type: String,
      enum: ["like", "comment", "follow", "moderation"],
      required: true,
    },

    image: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Image",
      default: null,
    },

    likeKey: {
      type: String,
      unique: true,
      sparse: true,
    },

    message: {
      type: String,
      required: true,
      maxlength: 500,
    },

    isRead: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

notificationSchema.index({
  recipient: 1,
  createdAt: -1,
});

notificationSchema.index({
  recipient: 1,
  isRead: 1,
});

notificationSchema.index({
  recipient: 1,
  sender: 1,
  type: 1,
  image: 1,
});

module.exports = mongoose.model(
  "Notification",
  notificationSchema
);