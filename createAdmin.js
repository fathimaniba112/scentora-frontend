const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
require("dotenv").config();

const Admin = require("./models/Admin");

async function createAdmin() {
  try {
    // connect to DB
    await mongoose.connect(process.env.MONGO_URI);
    console.log("MongoDB connected");

    // check if admin already exists
    const existing = await Admin.findOne({ email: "admin@scentora.com" });
    if (existing) {
      console.log("Admin already exists");
      process.exit();
    }

    // hash password
    const hashed = await bcrypt.hash("admin123", 10);

    // create admin
    await Admin.create({
      email: "admin@scentora.com",
      password: hashed,
      name: "Main Admin",
    });

    console.log("✅ Admin created successfully");
    process.exit();

  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

createAdmin();
