const express = require("express");
const router = express.Router();
const Wishlist = require("../models/Wishlist");
const authMiddleware = require("../middleware/authMiddleware");

// GET wishlist
router.get("/", authMiddleware, async (req, res) => {
  const wishlist = await Wishlist.find({ user: req.user._id }).populate("product");
  res.json(wishlist);
});

// ADD to wishlist
router.post("/add", authMiddleware, async (req, res) => {
  const { productId } = req.body;

  const exists = await Wishlist.findOne({
    user: req.user._id,
    product: productId,
  });

  if (exists) {
    return res.status(400).json({ message: "Already in wishlist" });
  }

  const item = await Wishlist.create({
    user: req.user._id,
    product: productId,
  });

  res.json(item);
});

// REMOVE from wishlist
router.delete("/remove/:id", authMiddleware, async (req, res) => {
  await Wishlist.findByIdAndDelete(req.params.id);
  res.json({ message: "Removed from wishlist" });
});

module.exports = router;
