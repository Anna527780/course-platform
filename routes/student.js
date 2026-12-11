"use strict";
const express = require("express");
const router = express.Router();
const { authenticateToken, optionalAuthenticateToken } = require("../middleware/auth");
const controller = require("../controllers/studentController");

router.get("/courses/:courseId", optionalAuthenticateToken, controller.getStudentCourse);

router.use(authenticateToken);
router.use((req, res, next) => {
  if (req.user.role !== "user") {
    return res.status(403).json({ message: "Обучение и оплата курсов доступны только студентам" });
  }
  next();
});
router.get("/my-courses", controller.getMyCourses);
router.get("/purchase-history", controller.getPurchaseHistory);
router.delete("/courses/:courseId/leave", controller.leaveCourse);
router.post("/courses/:courseId/hide", controller.hidePaidCourse);
router.post("/courses/:courseId/unhide", controller.unhidePaidCourse);
router.post("/courses/:courseId/enroll", controller.enrollInCourse);
router.post("/courses/:courseId/lessons/:lessonId/complete", controller.completeLesson);
router.post("/tests/:testId/submit", controller.submitTest);

module.exports = router;
