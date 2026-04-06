const mongoose = require("mongoose");

const UserSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true },
    title: String,
    firstName: String,
    lastName: String,
    countryCode: String,
    phone: String,
    dob: {
      day: String,
      month: String,
      year: String,
    },
    password: { type: String, required: true },
    location: String,

    avatar: String, // 🖼 profile image

    // Role-based fields
    role: {
      type: String,
      enum: ["user", "admin", "delivery"],
      default: "user"
    },

    // Delivery Boy specific fields
    uid: { type: String, unique: true, sparse: true }, // Auto-generated unique ID
    isActive: { type: Boolean, default: true },
    isOnline: { type: Boolean, default: false },
    totalDeliveries: { type: Number, default: 0 },
    totalEarnings: { type: Number, default: 0 },
    currentEarnings: { type: Number, default: 0 }, // Unpaid earnings

    lastLogin: Date,
    loginHistory: [{ loggedAt: { type: Date, default: Date.now } }],
  },
  { timestamps: true }
);

module.exports =
  mongoose.models.User || mongoose.model("User", UserSchema);
