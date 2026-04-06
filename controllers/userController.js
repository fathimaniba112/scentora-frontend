const User = require("../models/User");
const Order = require("../models/Order");
const bcrypt = require("bcryptjs");
const PDFDocument = require("pdfkit");

// PROFILE
exports.getProfile = async (req, res) => {
  const user = await User.findById(req.user.id).select("-password");
  res.json(user);
};

exports.updateProfile = async (req, res) => {
  const user = await User.findById(req.user.id);

  if (req.file) {
  user.avatar = `uploads/avatars/${req.file.filename}`;
}


  Object.assign(user, req.body);
  await user.save();

  res.json(user);
};

// CHANGE PASSWORD
exports.changePassword = async (req, res) => {
  const user = await User.findById(req.user.id);
  const match = await bcrypt.compare(req.body.oldPassword, user.password);
  if (!match) return res.status(400).json({ message: "Wrong password" });

  user.password = await bcrypt.hash(req.body.newPassword, 10);
  await user.save();

  res.json({ message: "Password changed" });
};

// ORDERS
exports.getMyOrders = async (req, res) => {
  const orders = await Order.find({ userId: req.user.id })
    .populate("products.productId")   // ⭐⭐⭐ THIS FIXES PRODUCT IMAGE
    .sort({ createdAt: -1 });

  res.json(orders);
};


exports.getOrderDetails = async (req, res) => {
  const order = await Order.findById(req.params.id);
  res.json(order);
};

// INVOICE PDF
exports.downloadInvoice = async (req, res) => {
  const order = await Order.findById(req.params.id);

  const doc = new PDFDocument();
  res.setHeader("Content-Disposition", `attachment; filename=invoice-${order.orderId}.pdf`);
  doc.pipe(res);

  doc.fontSize(18).text("SCENTORA INVOICE");
  doc.moveDown();
  doc.text(`Order ID: ${order.orderId}`);
  doc.text(`Amount: ₹${order.amount}`);
  doc.text(`Status: ${order.status}`);
  doc.text(`Date: ${order.createdAt.toDateString()}`);

  doc.end();
};
