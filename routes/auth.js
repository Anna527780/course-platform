const { authenticateToken } = require("../middleware/auth");
const express = require("express");
const router = express.Router();
const authController = require("../controllers/authController");

router.post("/register", authController.register);
router.post("/login", authController.login);

// Получение профиля
router.get("/profile", authenticateToken, authController.getProfile);

// Обновление профиля (новый маршрут)
router.put("/profile", authenticateToken, authController.updateProfile);

module.exports = router;
