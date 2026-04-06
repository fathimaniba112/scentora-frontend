const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const nodemailer = require("nodemailer");
const crypto = require("crypto");
const multer = require("multer");
const path = require("path");
const mongoose = require("mongoose");

const User = require("../models/User");
const Order = require("../models/Order");
const { authMiddleware, requireAdmin, requireDelivery, requireAdminOrDelivery } = require("../middleware/auth");

const router = express.Router();

// Configure multer for delivery proof uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/delivery-proofs/");
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, "delivery-" + uniqueSuffix + path.extname(file.originalname));
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed"));
    }
  },
});

// Create uploads directory if it doesn't exist
const fs = require("fs");
const dir = "uploads/delivery-proofs";
if (!fs.existsSync(dir)) {
  fs.mkdirSync(dir, { recursive: true });
}

// Configure nodemailer
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// ==================== ADMIN ROUTES ====================

// Register Delivery Boy (Admin Only)
router.post("/register-delivery-boy", authMiddleware, requireAdmin, async (req, res) => {
  try {
    const { firstName, lastName, email, phone, password } = req.body;

    // Validate required fields
    if (!firstName || !lastName || !email || !phone || !password) {
      return res.status(400).json({ message: "All fields are required" });
    }

    // Check if email already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: "Email already exists" });
    }

    // Validate password strength
    if (password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters long" });
    }

    // Generate UID
    const uid = "DB" + crypto.randomBytes(4).toString("hex").toUpperCase();

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Create delivery boy
    const deliveryBoy = new User({
      email,
      firstName,
      lastName,
      phone,
      password: hashedPassword,
      role: "delivery",
      uid,
      isActive: true,
      isOnline: false,
    });

    await deliveryBoy.save();

    // Send email with credentials (don't fail if email fails)
    let emailSent = false;
    try {
      if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
        const mailOptions = {
          from: process.env.EMAIL_USER,
          to: email,
          subject: "Welcome to Scentora - Delivery Boy Account Created",
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
              <h2 style="color: #333;">Welcome to Scentora Delivery Team!</h2>
              <p>Dear ${firstName} ${lastName},</p>
              <p>Your delivery boy account has been created successfully.</p>
              <div style="background: #f5f5f5; padding: 20px; margin: 20px 0; border-radius: 5px;">
                <h3 style="margin-top: 0;">Your Login Credentials:</h3>
                <p><strong>UID:</strong> ${uid}</p>
                <p><strong>Password:</strong> ${password}</p>
                <p><strong>Login URL:</strong> <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/delivery/login">Delivery Login</a></p>
              </div>
              <p style="color: #d32f2f;"><strong>Important:</strong> Please change your password after first login.</p>
              <p>Best regards,<br>Scentora Team</p>
            </div>
          `,
        };

        await transporter.sendMail(mailOptions);
        emailSent = true;
      }
    } catch (emailError) {
      console.error("Email sending failed:", emailError.message);
      // Don't fail registration if email fails
    }

    res.status(201).json({
      message: `Delivery boy registered successfully${emailSent ? '. Credentials sent via email.' : '. Email sending failed - please share credentials manually.'}`,
      deliveryBoy: {
        id: deliveryBoy._id,
        uid,
        firstName,
        lastName,
        email,
        phone,
        password, // Include plain password for admin to see
        emailSent,
      },
    });
  } catch (error) {
    console.error("Registration error:", error);
    res.status(500).json({ message: "Server error during registration" });
  }
});

// Get All Delivery Boys (Admin Only)
router.get("/delivery-boys", authMiddleware, requireAdmin, async (req, res) => {
  try {
    const deliveryBoys = await User.find({ role: "delivery" })
      .select("-password")
      .sort({ createdAt: -1 });

    res.json(deliveryBoys);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
});

// Update Delivery Boy (Admin Only)
router.put("/delivery-boys/:id", authMiddleware, requireAdmin, async (req, res) => {
  try {
    const { firstName, lastName, email, phone, isActive } = req.body;

    const deliveryBoy = await User.findByIdAndUpdate(
      req.params.id,
      { firstName, lastName, email, phone, isActive },
      { new: true }
    ).select("-password");

    if (!deliveryBoy) {
      return res.status(404).json({ message: "Delivery boy not found" });
    }

    res.json(deliveryBoy);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
});

// Delete Delivery Boy (Admin Only)
router.delete("/delivery-boys/:id", authMiddleware, requireAdmin, async (req, res) => {
  try {
    const deliveryBoy = await User.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );

    if (!deliveryBoy) {
      return res.status(404).json({ message: "Delivery boy not found" });
    }

    res.json({ message: "Delivery boy deactivated successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
});

// Assign Order to Delivery Boy (Admin Only)
router.post("/assign-order", authMiddleware, requireAdmin, async (req, res) => {
  try {
    const { orderId, deliveryBoyId, deliveryCharge } = req.body;

    // Check if delivery boy is online
    const deliveryBoy = await User.findById(deliveryBoyId);
    if (!deliveryBoy || deliveryBoy.role !== "delivery" || !deliveryBoy.isOnline) {
      return res.status(400).json({ message: "Delivery boy is not available" });
    }

    const order = await Order.findByIdAndUpdate(
      orderId,
      {
        deliveryBoyId,
        deliveryCharge: deliveryCharge || 50, // Default ₹50
        assignedAt: new Date(),
        deliveryStatus: "Pending",
      },
      { new: true }
    ).populate("userId", "firstName lastName phone");

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    res.json({ message: "Order assigned successfully", order });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
});

// ==================== DELIVERY BOY ROUTES ====================

// Delivery Boy Login
router.post("/login", async (req, res) => {
  try {
    const { uid, password } = req.body;

    const deliveryBoy = await User.findOne({ uid, role: "delivery" });
    if (!deliveryBoy) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    if (!deliveryBoy.isActive) {
      return res.status(400).json({ message: "Account is deactivated" });
    }

    const isMatch = await bcrypt.compare(password, deliveryBoy.password);
    if (!isMatch) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    // Update last login
    deliveryBoy.lastLogin = new Date();
    deliveryBoy.loginHistory.push({ loggedAt: new Date() });
    await deliveryBoy.save();

    const token = jwt.sign(
      { id: deliveryBoy._id, role: deliveryBoy.role },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({
      token,
      deliveryBoy: {
        id: deliveryBoy._id,
        uid: deliveryBoy.uid,
        firstName: deliveryBoy.firstName,
        lastName: deliveryBoy.lastName,
        isOnline: deliveryBoy.isOnline,
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
});

// Toggle Online/Offline Status
router.put("/status", authMiddleware, requireDelivery, async (req, res) => {
  try {
    const { isOnline } = req.body;

    const deliveryBoy = await User.findByIdAndUpdate(
      req.user.id,
      { isOnline },
      { new: true }
    ).select("-password");

    res.json({
      message: `Status updated to ${isOnline ? "Online" : "Offline"}`,
      deliveryBoy,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
});

// Get Delivery Boy Dashboard Stats
router.get("/dashboard", authMiddleware, requireDelivery, async (req, res) => {
  try {
    const deliveryBoyId = req.user.id;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Get all assigned orders
    const totalAssigned = await Order.countDocuments({ deliveryBoyId });

    // Get pending deliveries
    const pendingDeliveries = await Order.countDocuments({
      deliveryBoyId,
      deliveryStatus: { $in: ["Pending", "Picked", "OutForDelivery"] },
    });

    // Get delivered orders
    const deliveredOrders = await Order.countDocuments({
      deliveryBoyId,
      deliveryStatus: "Delivered",
    });

    // Get today's deliveries
    const todaysDeliveries = await Order.countDocuments({
      deliveryBoyId,
      assignedAt: { $gte: today, $lt: tomorrow },
    });

    // Calculate earnings
    const earningsResult = await Order.aggregate([
      { $match: { deliveryBoyId: new mongoose.Types.ObjectId(deliveryBoyId) } },
      {
        $group: {
          _id: null,
          totalEarnings: { $sum: "$deliveryCharge" },
          todaysEarnings: {
            $sum: {
              $cond: [
                { $gte: ["$deliveredAt", today] },
                "$deliveryCharge",
                0,
              ],
            },
          },
        },
      },
    ]);

    const earnings = earningsResult[0] || { totalEarnings: 0, todaysEarnings: 0 };

    res.json({
      stats: {
        totalAssigned,
        pendingOrders: pendingDeliveries,
        deliveredOrders,
        todaysDeliveries,
        totalEarnings: earnings.totalEarnings,
        todaysEarnings: earnings.todaysEarnings,
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
});

// Get Assigned Orders
router.get("/orders", authMiddleware, requireDelivery, async (req, res) => {
  try {
    const { status, period } = req.query;
    const deliveryBoyId = req.user.id;
    let query = { deliveryBoyId };

    if (status) {
      if (status === 'pending') {
        query.deliveryStatus = { $in: ["Pending", "Picked", "OutForDelivery"] };
      } else if (status === 'delivered') {
        query.deliveryStatus = "Delivered";
      } else if (status === 'assigned') {
        // All assigned orders
      }
    }

    if (period) {
      const now = new Date();
      let startDate;
      if (period === 'today') {
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      } else if (period === 'week') {
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      } else if (period === 'month') {
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      } else if (period === 'year') {
        startDate = new Date(now.getFullYear(), 0, 1);
      }
      // Filter by appropriate date field based on status
      if (status === 'assigned') {
        query.assignedAt = { $gte: startDate };
      } else if (status === 'delivered') {
        query.deliveredAt = { $gte: startDate };
      } else if (status === 'pending') {
        // For pending, maybe filter by assignedAt or no filter
        query.assignedAt = { $gte: startDate };
      }
    }

    const orders = await Order.find(query)
      .populate("userId", "firstName lastName phone")
      .populate("products.productId", "productName image")
      .sort({ assignedAt: -1 });

    res.json({ orders });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
});

// Get Earnings
router.get("/earnings", authMiddleware, requireDelivery, async (req, res) => {
  try {
    const { period } = req.query;
    const deliveryBoyId = req.user.id;
    let matchQuery = { deliveryBoyId: new mongoose.Types.ObjectId(deliveryBoyId), deliveryStatus: "Delivered" };

    if (period) {
      const now = new Date();
      let startDate;
      if (period === 'today') {
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      } else if (period === 'week') {
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      } else if (period === 'month') {
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      } else if (period === 'year') {
        startDate = new Date(now.getFullYear(), 0, 1);
      }
      matchQuery.deliveredAt = { $gte: startDate };
    }

    const earnings = await Order.find(matchQuery)
      .select("orderId deliveryCharge deliveredAt")
      .sort({ deliveredAt: -1 });

    res.json({ earnings });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
});

// Update Order Status
router.put("/orders/:orderId/status", authMiddleware, requireDelivery, async (req, res) => {
  try {
    const { status } = req.body;
    const orderId = req.params.orderId;

    // Validate status flow
    const validStatuses = ["Pending", "Picked", "OutForDelivery", "Delivered", "Failed"];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const order = await Order.findOne({ _id: orderId, deliveryBoyId: req.user.id });
    if (!order) {
      return res.status(404).json({ message: "Order not found or not assigned to you" });
    }

    // Validate status transition
    const currentStatus = order.deliveryStatus;
    const allowedTransitions = {
      Pending: ["Picked"],
      Picked: ["OutForDelivery"],
      OutForDelivery: ["Delivered", "Failed"],
      Delivered: [],
      Failed: ["Pending"], // Allow retry
    };

    if (!allowedTransitions[currentStatus]?.includes(status)) {
      return res.status(400).json({
        message: `Cannot change status from ${currentStatus} to ${status}`,
      });
    }

    // If marking as delivered, require delivery proof
    if (status === "Delivered" && !order.deliveryProof) {
      return res.status(400).json({ message: "Delivery proof required before marking as delivered" });
    }

    const updateData = { deliveryStatus: status };

    if (status === "Delivered") {
      updateData.deliveredAt = new Date();

      // Update delivery boy stats
      await User.findByIdAndUpdate(req.user.id, {
        $inc: { totalDeliveries: 1, totalEarnings: order.deliveryCharge, currentEarnings: order.deliveryCharge },
      });
    }

    const updatedOrder = await Order.findByIdAndUpdate(orderId, updateData, { new: true })
      .populate("userId", "firstName lastName phone")
      .populate("products.productId", "productName image");

    res.json({ message: "Order status updated successfully", order: updatedOrder });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
});

// Upload Delivery Proof
router.post("/orders/:orderId/proof", authMiddleware, requireDelivery, upload.single("proof"), async (req, res) => {
  try {
    const orderId = req.params.orderId;

    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded" });
    }

    const order = await Order.findOne({ _id: orderId, deliveryBoyId: req.user.id });
    if (!order) {
      return res.status(404).json({ message: "Order not found or not assigned to you" });
    }

    order.deliveryProof = req.file.path;
    await order.save();

    res.json({ message: "Delivery proof uploaded successfully", proof: req.file.path });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
});

// Get Delivery Boy Profile
router.get("/profile", authMiddleware, requireDelivery, async (req, res) => {
  try {
    const deliveryBoy = await User.findById(req.user.id).select("-password");
    res.json(deliveryBoy);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
});

// Change Password
router.put("/change-password", authMiddleware, requireDelivery, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    const deliveryBoy = await User.findById(req.user.id);
    if (!deliveryBoy) {
      return res.status(404).json({ message: "Delivery boy not found" });
    }

    // Verify current password
    const isMatch = await bcrypt.compare(currentPassword, deliveryBoy.password);
    if (!isMatch) {
      return res.status(400).json({ message: "Current password is incorrect" });
    }

    // Hash new password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    deliveryBoy.password = hashedPassword;
    await deliveryBoy.save();

    res.json({ message: "Password changed successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
});

// ==================== PAYOUT MANAGEMENT (ADMIN ONLY) ====================

// Get Delivery Boy Payout Summary (Admin Only)
router.get("/payout-summary", authMiddleware, requireAdmin, async (req, res) => {
  try {
    const deliveryBoys = await User.find({ role: "delivery", isActive: true })
      .select("firstName lastName uid totalEarnings currentEarnings totalDeliveries")
      .sort({ currentEarnings: -1 });

    const summary = {
      totalDeliveryBoys: deliveryBoys.length,
      totalUnpaidEarnings: deliveryBoys.reduce((sum, boy) => sum + boy.currentEarnings, 0),
      deliveryBoys: deliveryBoys.map(boy => ({
        id: boy._id,
        name: `${boy.firstName} ${boy.lastName}`,
        uid: boy.uid,
        totalDeliveries: boy.totalDeliveries,
        totalEarnings: boy.totalEarnings,
        currentEarnings: boy.currentEarnings,
      })),
    };

    res.json(summary);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
});

// Mark Earnings as Paid (Admin Only)
router.post("/mark-paid/:deliveryBoyId", authMiddleware, requireAdmin, async (req, res) => {
  try {
    const { amount } = req.body;

    const deliveryBoy = await User.findById(req.params.deliveryBoyId);
    if (!deliveryBoy || deliveryBoy.role !== "delivery") {
      return res.status(404).json({ message: "Delivery boy not found" });
    }

    if (amount > deliveryBoy.currentEarnings) {
      return res.status(400).json({ message: "Payment amount exceeds current earnings" });
    }

    deliveryBoy.currentEarnings -= amount;
    await deliveryBoy.save();

    res.json({
      message: "Payment marked as paid successfully",
      deliveryBoy: {
        id: deliveryBoy._id,
        name: `${deliveryBoy.firstName} ${deliveryBoy.lastName}`,
        remainingEarnings: deliveryBoy.currentEarnings,
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
});

// Get Delivery Boy Earnings History (For Delivery Boy)
router.get("/earnings-history", authMiddleware, requireDelivery, async (req, res) => {
  try {
    // For now, we'll return current earnings info
    // In a real app, you'd have a separate Earnings/Payout model
    const deliveryBoy = await User.findById(req.user.id)
      .select("totalEarnings currentEarnings totalDeliveries");

    // Get recent deliveries for earnings breakdown
    const recentDeliveries = await Order.find({
      deliveryBoyId: req.user.id,
      deliveryStatus: "Delivered"
    })
    .select("orderId deliveryCharge deliveredAt")
    .sort({ deliveredAt: -1 })
    .limit(10);

    res.json({
      summary: {
        totalEarnings: deliveryBoy.totalEarnings,
        currentEarnings: deliveryBoy.currentEarnings,
        totalDeliveries: deliveryBoy.totalDeliveries,
      },
      recentDeliveries: recentDeliveries.map(delivery => ({
        orderId: delivery.orderId,
        amount: delivery.deliveryCharge,
        date: delivery.deliveredAt,
      })),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
});

// Test Email Configuration (Admin Only)
router.post("/test-email", authMiddleware, requireAdmin, async (req, res) => {
  try {
    const { testEmail } = req.body;

    if (!testEmail) {
      return res.status(400).json({ message: "Test email address is required" });
    }

    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
      return res.status(400).json({ message: "Email configuration is missing in environment variables" });
    }

    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: testEmail,
      subject: "Scentora Email Test",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Email Configuration Test</h2>
          <p>This is a test email to verify your email configuration is working.</p>
          <p>If you received this email, your email settings are configured correctly.</p>
          <p>Best regards,<br>Scentora Team</p>
        </div>
      `,
    };

    await transporter.sendMail(mailOptions);

    res.json({ message: "Test email sent successfully! Check your inbox." });
  } catch (error) {
    console.error("Email test failed:", error);
    res.status(500).json({ 
      message: "Email test failed. Please check your email configuration.",
      error: error.message 
    });
  }
});

module.exports = router;