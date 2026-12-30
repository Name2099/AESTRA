const express = require("express");
const crypto = require("node:crypto");
const { rateLimit } = require("express-rate-limit");
const sendEmail = require("../utils/sendEmail");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { OAuth2Client } = require("google-auth-library");
const User = require("../models/User");
const Image = require("../models/Image");
const Notification = require("../models/Notification");
const authMiddleware = require("../middleware/authMiddleware");
const { fail, validId, validImage } = require("../routeHelpers");

const router = express.Router();
const googleClient = new OAuth2Client(
  process.env.GOOGLE_CLIENT_ID
);
const profileFields = "name email bio avatar followers following role";
const basicUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role || "user",
});

// SIGNUP
router.post("/signup", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (
      typeof name !== "string" || !name.trim() ||
      typeof email !== "string" || !email.trim() ||
      typeof password !== "string" || !password
    )
      return fail(res, 400, "All fields are required");

    if (name.trim().length > 50)
      return fail(res, 400, "Name must not exceed 50 characters");

    if (password.length < 8)
      return fail(res, 400, "Password must be at least 8 characters");

    const normalizedEmail = email.trim().toLowerCase();

    if (await User.findOne({ email: normalizedEmail }))
      return fail(res, 409, "Email already registered");

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: await bcrypt.hash(password, 12),
    });

    res.status(201).json({
      message: "Account created successfully",
      user: basicUser(user),
    });
  } catch (error) {
    if (error.code === 11000)
      return fail(res, 409, "Email already registered");

    console.error("Signup error:", error.message);
    fail(res, 500, "Signup failed");
  }
});

// LOGIN
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" || !email.trim() ||
      typeof password !== "string" || !password
    )
      return fail(res, 400, "Email and password are required");

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    }).select("+password");

    if (!user || !user.password) {
  return fail(res, 401, "Invalid email or password");
}

if (!(await bcrypt.compare(password, user.password))) {
  return fail(res, 401, "Invalid email or password");
}
    if (user.isSuspended) {
  return fail(res, 403, "Your account has been suspended.");
}

    const token = jwt.sign(
      { userId: user._id.toString() },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    res.json({
      message: "Login successful",
      token,
      user: basicUser(user),
    });
  } catch (error) {
    console.error("Login error:", error.message);
    fail(res, 500, "Login failed");
  }
});
// GOOGLE LOGIN AND SIGNUP
router.post("/google", async (req, res) => {
  try {
    const { credential } = req.body || {};

    if (
      typeof credential !== "string" ||
      !credential.trim()
    ) {
      return fail(res, 400, "Google credential is required.");
    }

    if (!process.env.GOOGLE_CLIENT_ID) {
      return fail(
        res,
        503,
        "Google authentication is not configured."
      );
    }

    let payload;

    try {
      const ticket = await googleClient.verifyIdToken({
        idToken: credential,
        audience: process.env.GOOGLE_CLIENT_ID,
      });

      payload = ticket.getPayload();
    } catch {
      return fail(res, 401, "Invalid Google credential.");
    }

    if (
      !payload ||
      !payload.sub ||
      !payload.email ||
      payload.email_verified !== true
    ) {
      return fail(
        res,
        401,
        "Google account verification failed."
      );
    }

    const googleId = payload.sub;
    const email = payload.email.trim().toLowerCase();

    const name =
      (payload.name || "").trim().slice(0, 50) ||
      "AESTRA User";

    // Find existing Google user
    let user = await User.findOne({ googleId });

    // Create account for new Google user
    if (!user) {
      const existingUser = await User.findOne({ email });

      if (existingUser) {
        return fail(
          res,
          409,
          "This email is already registered. Please use your existing login method."
        );
      }

      user = await User.create({
        name,
        email,
        googleId,
        authProvider: "google",
        role: "user",
      });
    }

    // Prevent suspended users from signing in
    if (user.isSuspended) {
      return fail(
        res,
        403,
        "Your account has been suspended."
      );
    }

    // Generate AESTRA JWT
    const token = jwt.sign(
      { userId: user._id.toString() },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    res.json({
      message: "Google sign-in successful",
      token,
      user: basicUser(user),
    });

  } catch (error) {
    if (error.code === 11000) {
      return fail(
        res,
        409,
        "Account already exists. Please try signing in again."
      );
    }

    console.error("Google authentication error:", error.message);

    fail(res, 500, "Google authentication failed.");
  }
});

// PUBLIC CREATOR PROFILE
router.get("/creator/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!validId(id))
      return fail(res, 400, "Invalid creator ID.");

    const user = await User.findById(id)
      .select("name bio avatar followers following");

    if (!user)
      return fail(res, 404, "Creator not found.");

    const images = await Image.find({ uploadedBy: id })
      .sort({ createdAt: -1 });

    res.json({
      user: {
        id: user._id,
        name: user.name,
        bio: user.bio,
        avatar: user.avatar,
        followers: user.followers.length,
        following: user.following.length,
      },
      images,
    });
  } catch {
    fail(res, 500, "Unable to load creator profile.");
  }
});

// GET FOLLOWERS OR FOLLOWING
router.get("/creator/:id/connections/:type", async (req, res) => {
  try {
    const { id, type } = req.params;

    if (!validId(id))
      return fail(res, 400, "Invalid user ID.");

    if (!["followers", "following"].includes(type))
      return fail(res, 400, "Invalid connection type.");

    const user = await User.findById(id)
      .select(type)
      .populate(type, "name avatar");

    if (!user)
      return fail(res, 404, "User not found.");

    res.json({
      users: user[type].filter(Boolean),
    });
  } catch {
    fail(res, 500, "Unable to load users.");
  }
});

// PASSWORD RECOVERY (public routes)
const recoveryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many requests. Please try again later." },
});
const sendOtpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many OTP requests. Please try again later." },
});
const recoveryEmail = (value) => typeof value === "string" && value.length <= 254
  && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
  ? value.trim().toLowerCase() : null;
const otpHash = (email, otp) => crypto.createHmac("sha256", process.env.JWT_SECRET)
  .update(`aestra-password-otp:${email}:${otp}`).digest("hex");
const tokenHash = (token) => crypto.createHash("sha256").update(token).digest("hex");
const eligible = { password: { $type: "string", $ne: "" }, isSuspended: { $ne: true } };
const genericRecovery = "If your account is eligible, a verification code will be sent to your email.";

router.post("/forgot-password", sendOtpLimiter, async (req, res) => {
  try {
    const email = recoveryEmail(req.body?.email);
    if (!email) return fail(res, 400, "Enter a valid email address.");
    const otp = crypto.randomInt(0, 1000000).toString().padStart(6, "0");
    const hash = otpHash(email, otp);
    const now = Date.now();
    // Atomic per-account cooldown: at least 60 seconds between codes.
    const user = await User.findOneAndUpdate({
      email, ...eligible,
      $or: [
        { resetOtpExpires: { $exists: false } },
        { resetOtpExpires: { $lte: new Date(now + 4 * 60 * 1000) } },
      ],
    }, {
      $set: { resetOtpHash: hash, resetOtpExpires: new Date(now + 5 * 60 * 1000), resetOtpAttempts: 0 },
      $unset: { resetTokenHash: 1, resetTokenExpires: 1 },
    });
    // Respond before SMTP delivery to reduce account-enumeration timing differences.
    res.json({ message: genericRecovery });
    if (user) {
      try {
        await sendEmail({ to: email, subject: "AESTRA - Password reset code",
          text: `Your AESTRA verification code is ${otp}. It expires in 5 minutes. If you did not request this, ignore this email.`,
          html: `<h1>AESTRA.</h1><p>Your password reset code is:</p><h2>${otp}</h2><p>Expires in 5 minutes. Do not share this code.</p>` });
      } catch (error) {
        console.error("Password recovery email failed:", error.code || "SMTP error");
      }
    }
  } catch (error) {
    console.error("Forgot password error:", error.message);
    if (!res.headersSent) return fail(res, 500, "Unable to process request.");
  }
});

router.post("/verify-otp", recoveryLimiter, async (req, res) => {
  try {
    const email = recoveryEmail(req.body?.email);
    const otp = req.body?.otp;
    if (!email || typeof otp !== "string" || !/^\d{6}$/.test(otp))
      return fail(res, 400, "Enter a valid email and six-digit code.");
    const hash = otpHash(email, otp);
    const filter = { email, ...eligible, resetOtpExpires: { $gt: new Date() }, resetOtpAttempts: { $lt: 5 } };
    const resetToken = crypto.randomBytes(32).toString("hex");
    // Consume a correct OTP atomically so it cannot be reused.
    const result = await User.updateOne({ ...filter, resetOtpHash: hash }, {
      $set: { resetTokenHash: tokenHash(resetToken), resetTokenExpires: new Date(Date.now() + 10 * 60 * 1000) },
      $unset: { resetOtpHash: 1 },
    });
    if (result.modifiedCount === 1) return res.json({ message: "OTP verified successfully.", resetToken });
    await User.updateOne({ ...filter, resetOtpHash: { $exists: true, $ne: hash } }, { $inc: { resetOtpAttempts: 1 } });
    return fail(res, 400, "Invalid or expired code. Request a new code if needed.");
  } catch (error) {
    console.error("OTP verification error:", error.message);
    return fail(res, 500, "Unable to verify code.");
  }
});

router.post("/reset-password", recoveryLimiter, async (req, res) => {
  try {
    const { email: rawEmail, resetToken, password, confirmPassword } = req.body || {};
    const email = recoveryEmail(rawEmail);
    if (!email || typeof resetToken !== "string" || !/^[a-f0-9]{64}$/.test(resetToken))
      return fail(res, 400, "Invalid reset request.");
    if (typeof password !== "string" || password.length < 8 || Buffer.byteLength(password, "utf8") > 72)
      return fail(res, 400, "Password must be at least 8 characters and at most 72 UTF-8 bytes.");
    if (password !== confirmPassword) return fail(res, 400, "Passwords do not match.");
    const filter = { email, ...eligible, resetTokenHash: tokenHash(resetToken), resetTokenExpires: { $gt: new Date() } };
    if (!(await User.exists(filter))) return fail(res, 400, "Invalid or expired reset authorization.");
    const hashedPassword = await bcrypt.hash(password, 12);
    const result = await User.updateOne({ ...filter, resetTokenExpires: { $gt: new Date() } }, {
      $set: { password: hashedPassword },
      $unset: { resetOtpHash: 1, resetOtpExpires: 1, resetOtpAttempts: 1, resetTokenHash: 1, resetTokenExpires: 1 },
    }, { runValidators: true });
    if (result.modifiedCount !== 1) return fail(res, 400, "Invalid or expired reset authorization.");
    return res.json({ message: "Password reset successfully. Please log in." });
  } catch (error) {
    console.error("Password reset error:", error.message);
    return fail(res, 500, "Unable to reset password.");
  }
});

// All routes below require login
router.use(authMiddleware);
// GET ACCOUNT SECURITY STATUS
router.get("/security", async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .select("email +password +googleId");

    if (!user) {
      return fail(res, 404, "User not found.");
    }

    res.json({
      email: user.email,
      hasPassword: Boolean(user.password),
      googleConnected: Boolean(user.googleId),
    });

  } catch (error) {
    console.error("Security status error:", error.message);

    return fail(
      res,
      500,
      "Unable to load account security."
    );
  }
});

// LINK GOOGLE TO EXISTING ACCOUNT
router.post("/link-google", async (req, res) => {
  try {
    const { credential, password } = req.body || {};

    if (
      typeof credential !== "string" ||
      !credential.trim() ||
      typeof password !== "string" ||
      !password
    ) {
      return fail(
        res,
        400,
        "Google credential and password are required."
      );
    }

    if (!process.env.GOOGLE_CLIENT_ID) {
      return fail(
        res,
        503,
        "Google authentication is not configured."
      );
    }

    // FIND CURRENT ACCOUNT
    const user = await User.findById(req.user._id)
      .select("+password +googleId");

    if (!user) {
      return fail(res, 404, "User not found.");
    }

    if (user.isSuspended) {
      return fail(
        res,
        403,
        "Your account has been suspended."
      );
    }

    if (user.googleId) {
      return fail(
        res,
        409,
        "Google is already connected to your account."
      );
    }

    // VERIFY EXISTING PASSWORD
    if (
      !user.password ||
      !(await bcrypt.compare(password, user.password))
    ) {
      return fail(
        res,
        401,
        "Incorrect account password."
      );
    }

    // VERIFY GOOGLE ID TOKEN
    let payload;

    try {
      const ticket = await googleClient.verifyIdToken({
        idToken: credential,
        audience: process.env.GOOGLE_CLIENT_ID,
      });

      payload = ticket.getPayload();

    } catch {
      return fail(
        res,
        401,
        "Invalid Google credential."
      );
    }

    if (
      !payload ||
      !payload.sub ||
      !payload.email ||
      payload.email_verified !== true
    ) {
      return fail(
        res,
        401,
        "Google account verification failed."
      );
    }

    // CHECK EMAIL MATCH
    const googleEmail =
      payload.email.trim().toLowerCase();

    if (googleEmail !== user.email) {
      return fail(
        res,
        400,
        "Your Google email must match your AESTRA email."
      );
    }

    // PREVENT DUPLICATE GOOGLE CONNECTIONS
    const existingGoogleUser = await User.findOne({
      googleId: payload.sub,
      _id: { $ne: user._id },
    });

    if (existingGoogleUser) {
      return fail(
        res,
        409,
        "This Google account is already connected to another user."
      );
    }

    // LINK GOOGLE WITHOUT CHANGING EXISTING DATA
    const result = await User.updateOne(
      {
        _id: user._id,
        email: user.email,
        password: user.password,
        isSuspended: { $ne: true },
        googleId: { $exists: false },
      },
      {
        $set: {
          googleId: payload.sub,
        },
      },
      {
        runValidators: true,
      }
    );

    if (result.modifiedCount !== 1) {
      return fail(
        res,
        409,
        "Account status changed. Please try again."
      );
    }

    res.json({
      message: "Google account connected successfully!",
      googleConnected: true,
      hasPassword: true,
    });

  } catch (error) {
    if (error.code === 11000) {
      return fail(
        res,
        409,
        "This Google account is already connected."
      );
    }

    console.error("Google linking error:", error.message);

    return fail(
      res,
      500,
      "Unable to connect Google account."
    );
  }
});

// SET PASSWORD FOR GOOGLE USERS
router.post("/set-password", async (req, res) => {
  try {
    const { password, confirmPassword, credential } =
      req.body || {};

    // VALIDATE PASSWORD
    if (
      typeof password !== "string" ||
      typeof confirmPassword !== "string"
    ) {
      return fail(res, 400, "Password is required.");
    }

    if (password.length < 8) {
      return fail(
        res,
        400,
        "Password must be at least 8 characters."
      );
    }

    if (Buffer.byteLength(password, "utf8") > 72) {
      return fail(res, 400, "Password is too long.");
    }

    if (password !== confirmPassword) {
      return fail(res, 400, "Passwords do not match.");
    }

    // FIND CURRENT USER
    const user = await User.findById(req.user._id)
      .select("+password +googleId");

    if (!user) {
      return fail(res, 404, "User not found.");
    }

    if (user.isSuspended) {
      return fail(res, 403, "Account suspended.");
    }

    if (user.password) {
      return fail(
        res,
        409,
        "Password already configured. Use Change Password."
      );
    }

    if (!user.googleId) {
      return fail(
        res,
        400,
        "Google account is not connected."
      );
    }

    // VERIFY GOOGLE IDENTITY
    if (
      typeof credential !== "string" ||
      !credential.trim()
    ) {
      return fail(
        res,
        400,
        "Google verification is required."
      );
    }

    if (!process.env.GOOGLE_CLIENT_ID) {
      return fail(
        res,
        503,
        "Google authentication is not configured."
      );
    }

    let payload;

    try {
      const ticket = await googleClient.verifyIdToken({
        idToken: credential,
        audience: process.env.GOOGLE_CLIENT_ID,
      });

      payload = ticket.getPayload();

    } catch {
      return fail(
        res,
        401,
        "Invalid Google credential."
      );
    }

    if (
      !payload ||
      payload.sub !== user.googleId ||
      payload.email_verified !== true ||
      payload.email?.trim().toLowerCase() !== user.email
    ) {
      return fail(
        res,
        403,
        "Please verify your connected Google account."
      );
    }

    // HASH NEW PASSWORD
    const hashedPassword = await bcrypt.hash(password, 12);

    // UPDATE EXISTING ACCOUNT
    const result = await User.updateOne(
      {
        _id: user._id,
        email: user.email,
        googleId: user.googleId,
        password: { $exists: false },
        isSuspended: { $ne: true },
      },
      {
        $set: {
          password: hashedPassword,
        },
      },
      {
        runValidators: true,
      }
    );

    if (result.modifiedCount !== 1) {
      return fail(
        res,
        409,
        "Account status changed. Please try again."
      );
    }

    res.json({
      message: "Password created successfully!",
      hasPassword: true,
      googleConnected: true,
    });

  } catch (error) {
    console.error("Set password error:", error.message);

    return fail(
      res,
      500,
      "Unable to create password."
    );
  }
});

// VERIFY LOGGED-IN USER
router.get("/me", async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .select(profileFields);

    if (!user) return fail(res, 404, "User not found.");

    res.json({
      message: "Authenticated user verified",
      user: {
        ...basicUser(user),
        bio: user.bio || "",
        avatar: user.avatar || "",
        followers: user.followers?.length || 0,
        following: user.following?.length || 0,
      },
    });
  } catch {
    fail(res, 500, "Unable to load profile.");
  }
});

// GET PROFILE
router.get("/profile", async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .select(profileFields);

    if (!user) return fail(res, 404, "User not found.");

    res.json({ user });
  } catch {
    fail(res, 500, "Unable to load profile.");
  }
});

// UPDATE PROFILE
async function updateProfile(req, res) {
  try {
    const { name, bio, avatar } = req.body;

    if (
      typeof name !== "string" ||
      !name.trim() || name.trim().length > 50
    )
      return fail(res, 400, "Enter a valid display name.");

    if (typeof bio !== "string" || bio.length > 300)
      return fail(res, 400, "Bio must be within 300 characters.");

    const imagePattern =
      /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

    if (
      typeof avatar !== "string" ||
      avatar.length > 2800000 ||
      (avatar !== "" && !imagePattern.test(avatar))
    )
      return fail(res, 400, "Invalid profile picture.");

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: { name: name.trim(), bio: bio.trim(), avatar } },
      { new: true, runValidators: true }
    ).select(profileFields);

    if (!user) return fail(res, 404, "User not found.");

    res.json({
      message: "Profile updated successfully.",
      user: { ...user.toObject(), id: user._id },
    });
  } catch (error) {
    console.error("Profile update error:", error.message);
    fail(res, 500, "Unable to update profile.");
  }
}

router.put("/profile", updateProfile);
router.patch("/profile", updateProfile);

// GET SAVED IMAGES
router.get("/saved", async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .select("savedImages");

    if (!user) return fail(res, 404, "User not found.");

    res.json({ images: user.savedImages || [] });
  } catch {
    fail(res, 500, "Unable to load saved images.");
  }
});

// SAVE IMAGE
router.post("/saved", async (req, res) => {
  try {
    const { imageId, source } = req.body;

    if (!validImage(imageId, source))
      return fail(res, 400, "Invalid image information.");

    await User.updateOne(
      {
        _id: req.user._id,
        savedImages: {
          $not: { $elemMatch: { imageId, source } },
        },
      },
      {
        $push: {
          savedImages: { imageId, source, savedAt: new Date() },
        },
      }
    );

    res.json({ message: "Image saved successfully.", saved: true });
  } catch {
    fail(res, 500, "Unable to save image.");
  }
});

// UNSAVE IMAGE
router.delete("/saved/:source/:imageId", async (req, res) => {
  try {
    const { source, imageId } = req.params;

    if (!validImage(imageId, source))
      return fail(res, 400, "Invalid image information.");

    await User.updateOne(
      { _id: req.user._id },
      { $pull: { savedImages: { imageId, source } } }
    );

    res.json({
      message: "Image removed from collection.",
      saved: false,
    });
  } catch {
    fail(res, 500, "Unable to remove saved image.");
  }
});


// FOLLOW AND UNFOLLOW
async function updateFollow(req, res) {
  try {
    const { id } = req.params;
    const userId = req.user._id;

    if (!validId(id))
      return fail(res, 400, "Invalid creator ID.");

    if (String(userId) === id.toLowerCase())
      return fail(res, 400, "You cannot follow yourself.");

    const creator = await User.findById(id);

    if (!creator)
      return fail(res, 404, "Creator not found.");

    const follow = req.method === "POST";
    const operation = follow ? "$addToSet" : "$pull";

    await User.db.transaction(async (session) => {

      // Update current user's following list

      const result = await User.updateOne(
        { _id: userId },
        { [operation]: { following: creator._id } },
        { session }
      );

      // Update creator's followers list

      await User.updateOne(
        { _id: creator._id },
        { [operation]: { followers: userId } },
        { session }
      );

      // Create notification only for a new follow

      if (follow && result.modifiedCount > 0) {
        await Notification.updateOne(
          { recipient: creator._id, sender: userId, type: "follow" },
          { $setOnInsert: { message: "started following you." } },
          { session, upsert: true, timestamps: { updatedAt: false } }
        );
      }
    });

    const updated = await User.findById(id)
      .select("followers");

    res.json({
      message: follow
        ? "Creator followed successfully."
        : "Creator unfollowed successfully.",
      following: follow,
      followers: updated.followers.length,
    });
  } catch (error) {
    console.error("Follow error:", error.message);
    fail(res, 500, "Unable to update follow status.");
  }
}

router.post("/follow/:id", updateFollow);
router.delete("/follow/:id", updateFollow);

module.exports = router;
