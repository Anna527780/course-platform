const express = require("express");
const router = express.Router();
const { authenticateToken, isTeacherOrAdmin } = require("../middleware/auth");
const teacherController = require("../controllers/teacherController");

router.use(authenticateToken, isTeacherOrAdmin);
router.get("/dashboard", teacherController.getDashboard);
router.get("/courses/:courseId/students", teacherController.getCourseStudents);
router.post("/courses/:courseId/students/:studentId/message", teacherController.sendStudentMessage);
router.post("/courses/:courseId/students/:studentId/certificate-request", teacherController.requestCertificate);

router.get("/courses/:courseId/test-analytics", teacherController.getTestAnalytics);
router.get("/courses/:courseId/students/:studentId/test-analytics", teacherController.getTestAnalytics);
module.exports = router;
