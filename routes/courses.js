const express = require("express");
const router = express.Router();
const courseController = require("../controllers/courseController");
const { upload } = require("../controllers/courseController");
const {
  authenticateToken,
  isTeacherOrAdmin,
  canManageCourse,
} = require("../middleware/auth");

router.get("/", authenticateToken, courseController.getAllCourses);
router.get("/:id", authenticateToken, courseController.getCourseById);
router.post(
  "/",
  authenticateToken,
  isTeacherOrAdmin,
  upload.single("image"),
  courseController.createCourse,
);
router.put(
  "/:id",
  authenticateToken,
  canManageCourse,
  upload.single("image"),
  courseController.updateCourse,
);
router.delete(
  "/:id",
  authenticateToken,
  canManageCourse,
  courseController.deleteCourse,
);

// Legacy endpoint retained temporarily for backward compatibility.
// Individual student progress is handled by the LessonProgress model.
router.patch(
  "/:id/progress",
  authenticateToken,
  courseController.updateProgress,
);

module.exports = router;
