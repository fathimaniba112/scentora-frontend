const mongoose = require("mongoose");

const ProductSchema = new mongoose.Schema(
  {
    productId: String,
    productName: String,
    price: Number,
    stock: Number,
   category: {
      type: String,
      enum: [
       "Parfum / Extrait de Parfum",
        "Eau de Parfum (EDP)",
        "Eau de Toilette (EDT)",
        "Eau de Cologne (EDC)",
        "Eau Fraîche",
        "Body Mist / Body Spray",
        "Hair Mist / Hair Perfume",
        "Perfumed Body Lotion / Body Cream",
        "Perfume Oil / Roll-On Oil",
        "Solid Perfume"
      ],
      required: true,
    },

    status: String,
    description: String,
    image: String,

    // 🔥 NEW FIELD
    showIn: {
      type: [String],
      enum: ["iconics", "essentials", "featured", "hero"],
      default: [],
    },
  },
  { timestamps: true }
);

module.exports =
  mongoose.models.Product ||
  mongoose.model("Product", ProductSchema);
