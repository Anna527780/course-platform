const express = require("express");
const router = express.Router();
const { authenticateToken } = require("../middleware/auth");
const controller = require("../controllers/notificationController");

router.use(authenticateToken);
router.get("/", controller.list);
router.get("/unread-count", controller.unreadCount);
router.patch("/read-all", controller.markAllRead);
router.patch("/:id/read", controller.markRead);

router.delete("/", controller.clear);
router.delete("/:id", controller.remove);

module.exports = router;
