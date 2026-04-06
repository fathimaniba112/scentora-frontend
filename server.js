require("dotenv").config(); // ✅ MUST BE FIRST LINE


const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");
const connectDB = require("./db");
const productRoutes = require("./routes/productRoutes");
const authRoutes = require("./routes/auth");
const adminAuthRoutes = require("./routes/adminAuth");
 const userRoutes = require("./routes/userRoutes");
 const adminDashboardRoutes = require("./routes/adminDashboard");

const app = express();

// Middlewarea
app.use(cors());
app.use(express.json());
// Serve uploaded images


// Routes
app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/admin", adminAuthRoutes);
 app.use("/api/cart", require("./routes/cartRoute"));
app.use("/api/wishlist", require("./routes/wishlistRoute"));
app.use("/api/payment", require("./routes/paymentRoutes"));
app.use("/api/admin", require("./routes/adminOrders"));
app.use("/api/delivery", require("./routes/deliveryRoutes"));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.use("/api/user", userRoutes);
app.use("/api/orders", require("./routes/orderRoutes"));
app.use("/api/admin", adminDashboardRoutes);

// MongoDB connection
mongoose
  .connect("mongodb://127.0.0.1:27017/scentora")
  .then(() => console.log("MongoDB connected"))
  .catch((err) => console.error(err));

const PORT = 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
