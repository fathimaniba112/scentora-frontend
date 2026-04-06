const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
products: [
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    quantity: Number,
    price: Number,
  },
],

    amount: Number,
    paymentId: String,
    orderId: String,
    status: {
      type: String,
      enum: ["Pending", "Success", "Cancelled"],
      default: "Pending",
    },

    // Delivery related fields
    deliveryBoyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    deliveryStatus: {
      type: String,
      enum: ["Pending", "Picked", "OutForDelivery", "Delivered", "Failed"],
      default: "Pending",
    },
    deliveryProof: String, // Image path
    deliveryCharge: { type: Number, default: 0 },
    assignedAt: Date,
    deliveredAt: Date,
    deliveryAddress: {
      street: String,
      city: String,
      state: String,
      pincode: String,
      phone: String,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Order", orderSchema);
