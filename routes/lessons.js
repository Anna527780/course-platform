"use strict";

const express = require("express");
const router = express.Router();
const lessonController = require("../controllers/lessonController");
const { authenticateToken } = require("../middleware/auth");

router.use(authenticateToken);
router.get("/", lessonController.getLessons);
router.post("/", lessonController.upload, lessonController.createLesson);
router.put("/:lessonId", lessonController.upload, lessonController.updateLesson);
router.delete("/:lessonId", lessonController.deleteLesson);

module.exports = router;
