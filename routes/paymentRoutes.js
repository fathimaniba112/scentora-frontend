const express = require("express");
const router = express.Router();
const razorpayInstance = require("../config/razorpay");
const crypto = require("crypto");
const mongoose = require("mongoose"); // ✅ REQUIRED

const Order = require("../models/Order"); // ✅ CORRECT PLACE
const Product = require("../models/product"); // needed to update stock
const authMiddleware = require("../middleware/authMiddleware"); // ✅ REQUIRED


/* ================= CREATE ORDER ================= */
router.post("/create-order", authMiddleware, async (req, res) => {
  try {
    const { amount, products } = req.body;

    // ✅ VALIDATION (ADD HERE)
    if (!amount || amount <= 0) {
      return res.status(400).json({ message: "Invalid amount" });
    }

    if (!products || products.length === 0) {
      return res.status(400).json({ message: "Products missing" });
    }

    for (const p of products) {
      if (!p.productId) {
        return res.status(400).json({ message: "Invalid product data" });
      }
    }
    // ✅ END VALIDATION

    // --- Check stock availability before creating external payment order ---
    for (const p of products) {
      const prod = await Product.findById(p.productId);
      if (!prod) {
        return res.status(400).json({ message: `Product not found: ${p.productId}` });
      }
      if ((prod.stock || 0) < (p.quantity || 0)) {
        return res.status(400).json({ message: `Insufficient stock for ${prod.productName}` });
      }
    }

    const razorpayOrder = await razorpayInstance.orders.create({
      amount: amount * 100,
      currency: "INR",
      receipt: "receipt_" + Date.now(),
    });

    const newOrder = new Order({
      userId: req.user._id,
      products,
      amount,
      orderId: razorpayOrder.id,
      status: "Pending",
    });

    await newOrder.save();

    // NOTE: Stock decrement happens ONLY after successful payment verification in /verify-payment
    // This ensures stock is not reserved for abandoned or failed payments.

    res.json({
      orderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
      key: process.env.RAZORPAY_KEY_ID,
    });
  } catch (err) {
    console.error("Create order error:", err);
    res.status(500).json({ message: "Failed to create order" });
  }
});



/* ================= VERIFY PAYMENT ================= */

router.post("/verify-payment", async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = req.body;

    const crypto = require("crypto");

    const body = razorpay_order_id + "|" + razorpay_payment_id;

    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(body)
      .digest("hex");

    if (expectedSignature !== razorpay_signature) {
      return res.status(400).json({ message: "Invalid signature" });
    }

    // Find the order
    const order = await Order.findOne({ orderId: razorpay_order_id });
    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    // If already processed, return success (idempotent)
    if (order.paymentId) {
      return res.json({ success: true });
    }

    // Decrement stock for each product in order (without transaction for now)
    try {
      for (const p of order.products) {
        const quantity = p.quantity || 1;

        const updated = await Product.findOneAndUpdate(
          { _id: p.productId },
          { $inc: { stock: -quantity } },
          { new: true }
        );

        if (!updated) {
          throw new Error(`Product ${p.productId} not found during stock decrement`);
        }

        // Update product status based on new stock
        if ((updated.stock || 0) <= 0) {
          await Product.updateOne(
            { _id: p.productId },
            { $set: { status: "Out of Stock" } }
          );
          console.log(`Product ${p.productId} marked as Out of Stock (stock: ${updated.stock})`);
        } else if (updated.status === "Out of Stock" && updated.stock > 0) {
          // Restore to Available if stock recovered
          await Product.updateOne(
            { _id: p.productId },
            { $set: { status: "Available" } }
          );
          console.log(`Product ${p.productId} restored to Available (stock: ${updated.stock})`);
        }
      }

      // Update order status to Pending (admin will change to Success)
      order.paymentId = razorpay_payment_id;
      order.status = "Pending";
      await order.save();

      console.log(`Order ${razorpay_order_id} finalized successfully`);

      res.json({ success: true });
    } catch (err) {
      console.error("Payment finalization error:", err);
      res.status(500).json({ message: "Failed to finalize payment", error: err.message });
    }
  } catch (err) {
    console.error("❌ Verify Payment Error:", err);
    res.status(500).json({ message: "Payment verification failed" });
  }
});


module.exports = router;
 
