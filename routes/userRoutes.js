const express = require("express");
const router = express.Router();
const { authMiddleware } = require("../middleware/auth");
const upload = require("../middleware/upload");
const c = require("../controllers/userController");

router.get("/profile", authMiddleware, c.getProfile);
router.put("/profile", authMiddleware, upload.single("avatar"), c.updateProfile);
router.put("/change-password", authMiddleware, c.changePassword);

router.get("/orders", authMiddleware, c.getMyOrders);
router.get("/orders/:id", authMiddleware, c.getOrderDetails);
router.get("/orders/:id/invoice", authMiddleware, c.downloadInvoice);

module.exports = router;
