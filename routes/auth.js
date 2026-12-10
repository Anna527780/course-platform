const express = require("express");
const router = express.Router();
const authController = require("../controllers/authController");
const { authenticateToken, isAdmin } = require("../middleware/auth");

router.post("/register", authController.register);
router.post("/login", authController.login);
router.get("/profile", authenticateToken, authController.getProfile);
router.put("/profile", authenticateToken, authController.updateProfile);
router.patch("/password", authenticateToken, authController.changePassword);
router.patch(
  "/users/:id/role",
  authenticateToken,
  isAdmin,
  authController.updateUserRole,
);

module.exports = router;
