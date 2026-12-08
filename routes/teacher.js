const express = require("express");
const router = express.Router();
const { authenticateToken, isTeacherOrAdmin } = require("../middleware/auth");
const teacherController = require("../controllers/teacherController");

router.use(authenticateToken, isTeacherOrAdmin);
router.get("/dashboard", teacherController.getDashboard);

module.exports = router;
