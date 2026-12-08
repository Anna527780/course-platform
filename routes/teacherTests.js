const express = require("express");
const router = express.Router({ mergeParams: true });
const controller = require("../controllers/teacherTestController");
const { authenticateToken, isTeacherOrAdmin } = require("../middleware/auth");

router.use(authenticateToken, isTeacherOrAdmin);
router.get("/", controller.listTests);
router.post("/", controller.createTest);
router.put("/:testId", controller.updateTest);
router.delete("/:testId", controller.deleteTest);

module.exports = router;
