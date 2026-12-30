const mongoose = require("mongoose");

const savedImageSchema = new mongoose.Schema(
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
  {
    _id: false,
  }
);

const userSchema = new mongoose.Schema(
  {
    isSuspended: {
      type: Boolean,
      default: false,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    password: {
      type: String,
      required: function () {
        return !this.googleId;
      },
      select: false,
    },


resetOtpHash: {
  type: String,
  select: false,
},

resetOtpExpires: {
  type: Date,
  select: false,
},

resetOtpAttempts: {
  type: Number,
  default: 0,
  select: false,
},

resetTokenHash: {
  type: String,
  select: false,
},

resetTokenExpires: {
  type: Date,
  select: false,
},


    // GOOGLE AUTHENTICATION
    googleId: {
      type: String,
      unique: true,
      sparse: true,
      select: false,
    },

    authProvider: {
      type: String,
      enum: ["local", "google"],
      default: "local",
    },

    // USER OR ADMIN
    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user",
    },

    bio: {
      type: String,
      default: "",
      maxlength: 300,
    },

    avatar: {
      type: String,
      default: "",
    },

    followers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    following: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    savedImages: {
      type: [savedImageSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

const User = mongoose.model("User", userSchema);

module.exports = User;