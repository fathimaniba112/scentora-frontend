const express = require("express");
const router = express.Router();
const multer = require("multer");
const Product = require("../models/product");

// ================= MULTER CONFIG =================
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "uploads/");
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + "-" + file.originalname);
  },
});

const upload = multer({ storage });

// ================= ADD PRODUCT =================
router.post("/add", upload.single("image"), async (req, res) => {
  try {
    const price = Number(req.body.price);
    const stock = Number(req.body.stock);

    if (isNaN(price) || isNaN(stock)) {
      return res.status(400).json({
        message: "Price and Stock must be valid numbers",
      });
    }

    const productData = {
      productId: req.body.productId,
      productName: req.body.productName,
      price,
      stock,
      category: req.body.category,
      status: req.body.status,
      description: req.body.description,
      image: req.file ? req.file.filename : null,
     showIn: Array.isArray(req.body.showIn)
  ? req.body.showIn
  : [req.body.showIn],

    };

    const newProduct = new Product(productData);
    await newProduct.save();

    res.json({
      message: "Product saved successfully",
      product: newProduct,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error saving product", error });
  }
});

// ================= ICONICS PRODUCTS =================
router.get("/iconics", async (req, res) => {
  try {
    const products = await Product.find({
      showIn: "iconics",
      status: "Available",
      stock: { $gt: 0 },
    });

    res.json(products);
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch iconics" });
  }
});

// ================= ESSENTIALS PRODUCTS =================
router.get("/essentials", async (req, res) => {
  const products = await Product.find({
    showIn: "essentials",
    status: "Available",
    stock: { $gt: 0 },
  });
  res.json(products);
});
// ================= FEATURED PRODUCTS =================
router.get("/featured", async (req, res) => {
  try {
    const products = await Product.find({
      showIn: { $in: ["featured"] }, // ✅ FIX
      status: "Available",
      stock: { $gt: 0 },
    });

    res.json(products);
  } catch (error) {
    console.error("FEATURED ERROR:", error);
    res.status(500).json({ message: "Failed to fetch featured products" });
  }
});
// ================= PARFUM PRODUCTS =================
router.get("/parfum", async (req, res) => {
  try {
    const products = await Product.find({
      category: "Parfum / Extrait de Parfum",
      status: "Available",
      stock: { $gt: 0 },
    });

    res.json(products);
  } catch (error) {
    console.error("PARFUM ERROR:", error);
    res.status(500).json({ message: "Failed to fetch parfum products" });
  }
});
 
/* ================= EAU DE PARFUM (EDP) ================= */
router.get("/edp", async (req, res) => {
  try {
    const products = await Product.find({
      category: "Eau de Parfum (EDP)",
      status: "Available",
      stock: { $gt: 0 },
    });

    res.status(200).json(products);
  } catch (error) {
    console.error("EDP fetch error:", error);
    res.status(500).json({ message: "Failed to fetch EDP products" });
  }
});
//=============== GET Eau de Toilette (EDT) products==================================================
router.get("/edt", async (req, res) => {
  try {
    const products = await Product.find({
      category: "Eau de Toilette (EDT)",
      status: "Available",
      stock: { $gt: 0 },
    });

    res.status(200).json(products);
  } catch (error) {
    console.error("EDT fetch error:", error);
    res.status(500).json({ message: "Failed to fetch EDT products" });
  }
});

//=============== GET Eau de Cologne (EDC) products ==============================
router.get("/edc", async (req, res) => {
  try {
    const products = await Product.find({
      category: "Eau de Cologne (EDC)",
      status: "Available",
      stock: { $gt: 0 },
    });

    res.status(200).json(products);
  } catch (error) {
    console.error("EDC fetch error:", error);
    res.status(500).json({ message: "Failed to fetch EDC products" });
  }
});
//=========== GET PRODUCTS BY CATEGORY =====================
router.get("/category/:category", async (req, res) => {
  try {
    const category = decodeURIComponent(req.params.category);

    const products = await Product.find({
      category,
      status: "Available",
      stock: { $gt: 0 },
    });

    res.status(200).json(products);
  } catch (error) {
    console.error("Category fetch error:", error);
    res.status(500).json({ message: "Failed to fetch category products" });
  }
});
// ================= SEARCH SUGGESTIONS =================
// ================= SEARCH SUGGESTIONS =================
router.get("/search-suggestions", async (req, res) => {
  try {
    const q = req.query.q;

    if (!q) return res.json([]);

    const products = await Product.find({
      productName: { $regex: q, $options: "i" },
      status: "Available",
      stock: { $gt: 0 }
    }).limit(5);

    const categories = await Product.distinct("category", {
      category: { $regex: q, $options: "i" }
    });

    const collections = ["iconics", "essentials"].filter((c) =>
      c.includes(q.toLowerCase())
    );

    const results = [
      ...products.map((p) => ({
        label: p.productName,
        type: "Product",
        id: p._id
      })),
      ...categories.map((c) => ({
        label: c,
        type: "Category",
        value: c
      })),
      ...collections.map((c) => ({
        label: c.charAt(0).toUpperCase() + c.slice(1),
        type: "Collection",
        value: c
      }))
    ];

    res.json(results);
  } catch (err) {
    console.error("SEARCH ERROR:", err);
    res.status(500).json([]);
  }
});


// ================= GET ACTIVE PRODUCTS =================
router.get("/", async (req, res) => {
  try {
    const products = await Product.find({
      status: "Available",
      stock: { $gt: 0 },
    });

    res.json(products);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch products" });
  }
});

// ================= OUT OF STOCK =================
router.get("/outofstock", async (req, res) => {
  const products = await Product.find({ stock: { $lte: 0 } });
  res.json(products);
});

// ================= UPDATE PRODUCT =================
router.put("/:id", upload.single("image"), async (req, res) => {
  try {
    const price = Number(req.body.price);
    const stock = Number(req.body.stock);

    if (isNaN(price) || isNaN(stock)) {
      return res.status(400).json({
        message: "Price and Stock must be valid numbers",
      });
    }

    const updateData = {
      productId: req.body.productId,
      productName: req.body.productName,
      price,
      stock,
      category: req.body.category,
      status: req.body.status,
      description: req.body.description,
      showIn: Array.isArray(req.body.showIn)
        ? req.body.showIn
        : req.body.showIn
        ? [req.body.showIn]
        : [],
    };

    if (req.file) {
      updateData.image = req.file.filename;
    }

    const updatedProduct = await Product.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true }
    );

    if (!updatedProduct) {
      return res.status(404).json({ message: "Product not found" });
    }

    res.json({
      message: "Product updated successfully",
      product: updatedProduct,
    });
  } catch (error) {
    console.error("Update product error:", error);
    res.status(500).json({ message: "Error updating product", error: error.message });
  }
});
// ================= GET PRODUCT BY ID (KEEP THIS LAST) =================
router.get("/id/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!id.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({ message: "Invalid product ID" });
    }

    const product = await Product.findById(id);

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    res.json(product);
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch product" });
  }
});

module.exports = router;
