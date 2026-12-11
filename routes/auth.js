const express = require("express");
const router = express.Router();
const authController = require("../controllers/authController");
const { authenticateToken, isAdmin } = require("../middleware/auth");

router.post("/register", authController.register);
router.post("/login", authController.login);
router.get("/profile", authenticateToken, authController.getProfile);
router.put("/profile", authenticateToken, authController.updateProfile);
const multer = require("multer");
const fs = require("fs/promises");
const path = require("path");
const { randomUUID } = require("crypto");
const { User } = require("../models");
const avatarUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 1024 * 1024, files: 1 } });
router.post("/profile/avatar", authenticateToken, avatarUpload.single("avatar"), async (req, res, next) => {
  try {
    const b = req.file?.buffer;
    if (!b || req.file.mimetype !== "image/jpeg" || b.length < 4 || b[0] !== 255 || b[1] !== 216 || b[2] !== 255 || b[b.length-2] !== 255 || b[b.length-1] !== 217) return res.status(400).json({ message: "Выберите корректное изображение JPEG" });
    const user = await User.findByPk(req.user.id);
    if (!user) return res.status(404).json({ message: "Пользователь не найден" });
    const dir = path.join(__dirname, "../uploads/avatars");
    await fs.mkdir(dir, { recursive: true });
    const name = randomUUID() + ".jpg";
    await fs.writeFile(path.join(dir, name), b);
    res.json({ avatar: "/uploads/avatars/" + name });
  } catch (error) { next(error); }
});
router.patch("/password", authenticateToken, authController.changePassword);
router.patch(
  "/users/:id/role",
  authenticateToken,
  isAdmin,
  authController.updateUserRole,
);

module.exports = router;
