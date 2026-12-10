const express = require("express");
const router = express.Router();
const { authenticateToken, isAdmin } = require("../middleware/auth");
const controller = require("../controllers/adminController");

router.use(authenticateToken, isAdmin);
router.get("/moderation", controller.pendingContent);
router.get("/users", controller.listUsers);
router.patch("/users/:id/certificate-names", controller.updateCertificateNames);
router.post("/users/:id/notifications", controller.sendUserNotification);
router.patch("/moderation/:type/:id", controller.reviewContent);

module.exports = router;
