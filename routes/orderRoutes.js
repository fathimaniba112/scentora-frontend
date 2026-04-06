const express = require("express");
const router = express.Router();
const Order = require("../models/Order");
const authMiddleware = require("../middleware/authMiddleware");

// GET orders of logged-in user
// router.get("/my-orders", authMiddleware, async (req, res) => {
//   try {
//     const userId = req.user.id; // from token

//     const orders = await Order.find({ userId }).sort({ createdAt: -1 });

//     res.json(orders);
//   } catch (err) {
//     res.status(500).json({ message: "Failed to fetch orders" });
//   }
// });
// router.get("/my-orders", authMiddleware, async (req, res) => {
//   console.log("TOKEN USER:", req.user);

//   const orders = await Order.find({ userId: req.user.id });
//   console.log("ORDERS FOUND:", orders.length);

//   res.json(orders);
// });
router.get("/my-orders", authMiddleware, async (req, res) => {
  try {
    console.log("TOKEN USER:", req.user); // 👈 DEBUG

    const orders = await Order.find({ userId: req.user.id })
      .populate({
        path: "products.productId",
        select: "productName category image price",
      })
      .sort({ createdAt: -1 });

    console.log("ORDERS FOUND:", orders.length); // 👈 DEBUG

    res.json(orders);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch orders" });
  }
});


module.exports = router;
