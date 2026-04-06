const express = require("express");
const router = express.Router();

const Order = require("../models/Order");
const Product = require("../models/Product");
const User = require("../models/User");

router.get("/dashboard-stats", async (req, res) => {
  try {
    const totalOrders = await Order.countDocuments();
    const totalProducts = await Product.countDocuments();
    const totalCustomers = await User.countDocuments();

    const pendingOrders = await Order.countDocuments({ status: "Pending" });
    const successOrders = await Order.countDocuments({ status: "Success" });
    const cancelledOrders = await Order.countDocuments({ status: "Cancelled" });

    const revenueResult = await Order.aggregate([
      { $match: { status: "Success" } },
      { $group: { _id: null, totalRevenue: { $sum: "$amount" } } }
    ]);

    const totalRevenue = revenueResult[0]?.totalRevenue || 0;

    res.json({
      totalOrders,
      totalProducts,
      totalCustomers,
      pendingOrders,
      successOrders,
      cancelledOrders,
      totalRevenue
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Dashboard stats error" });
  }
});

module.exports = router;
