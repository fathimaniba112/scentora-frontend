const express = require("express");
const router = express.Router();
const Order = require("../models/Order");
const Product = require("../models/product");
const adminAuth = require("../middleware/adminAuth");
const mongoose = require("mongoose");

/**
 * GET ORDERS BY STATUS
 * /api/admin/orders/:status
 */
router.get("/orders/:status", adminAuth, async (req, res) => {
  try {
    const status = req.params.status;

   const orders = await Order.find({ status })
  .populate("userId", "name email")
  .populate("products.productId", "productName") // ✅ FIX
  .sort({ createdAt: -1 });


    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch orders" });
  }
});

/**
 * UPDATE ORDER STATUS
 * /api/admin/orders/:id
 * Handles Success and Cancelled status transitions
 * When cancelling a previously Success order, restores product stock
 */
router.put("/orders/:id", adminAuth, async (req, res) => {
  try {
    const { status } = req.body;

    if (!["Success", "Cancelled"].includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    // Fetch current order before updating
    const order = await Order.findById(req.params.id).populate("products.productId");
    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    const wasSuccess = order.status === "Success";
    const nowCancelling = status === "Cancelled";

    // If transitioning from Success to Cancelled, restore stock
    if (wasSuccess && nowCancelling) {
      const session = await mongoose.startSession();
      try {
        session.startTransaction();

        for (const p of order.products) {
          const quantity = p.quantity || 1;

          const updated = await Product.findOneAndUpdate(
            { _id: p.productId },
            { $inc: { stock: quantity } }, // restore stock
            { new: true, session }
          );

          if (updated) {
            // If stock > 0 and product was out of stock, restore status
            if ((updated.stock || 0) > 0 && updated.status === "Out of Stock") {
              await Product.updateOne(
                { _id: p.productId },
                { $set: { status: "Available" } },
                { session }
              );
              console.log(`Product ${p.productId} restored to Available during cancellation (stock: ${updated.stock})`);
            }
          }
        }

        // Update order status
        order.status = "Cancelled";
        await order.save({ session });

        await session.commitTransaction();
        console.log(`Order ${req.params.id} cancelled and stock restored`);

        res.json({
          message: "Order cancelled and stock restored",
          order,
        });
      } catch (err) {
        await session.abortTransaction();
        console.error("Cancellation error:", err);
        res.status(500).json({ message: "Failed to cancel order", error: err.message });
      } finally {
        session.endSession();
      }
    } else {
      // Simple status update (no stock impact)
      const updatedOrder = await Order.findByIdAndUpdate(
        req.params.id,
        { status },
        { new: true }
      );

      res.json({
        message: "Order updated successfully",
        order: updatedOrder,
      });
    }
  } catch (error) {
    console.error("Update order error:", error);
    res.status(500).json({ message: "Failed to update order", error: error.message });
  }
});

module.exports = router;
