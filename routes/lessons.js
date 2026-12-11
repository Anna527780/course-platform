"use strict";

const express = require("express");
// Preserve :courseId from the parent route mounted in server.js.
const router = express.Router({ mergeParams: true });
const lessonController = require("../controllers/lessonController");
const { authenticateToken } = require("../middleware/auth");

router.use(authenticateToken);
router.get("/", lessonController.getLessons);
router.post("/", lessonController.upload, lessonController.validateUploadedFiles, lessonController.createLesson);
router.put("/:lessonId", lessonController.upload, lessonController.validateUploadedFiles, lessonController.updateLesson);
router.delete("/:lessonId", lessonController.deleteLesson);

module.exports = router;
