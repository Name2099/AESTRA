const mongoose = require("mongoose");

const reportSchema = new mongoose.Schema(
    {
        image: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Image",
            required: true
        },

        reportedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        reason: {
            type: String,
            required: true,
            trim: true,
            maxlength: 300
        },

        status: {
            type: String,
            enum: ["pending", "resolved", "rejected"],
            default: "pending"
        }
    },
    { timestamps: true }
);

reportSchema.index(
    { image: 1, reportedBy: 1 },
    { unique: true }
);

module.exports = mongoose.model("Report", reportSchema);