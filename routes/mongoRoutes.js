const express = require("express");
const router = express.Router();
const courseControllerMongo = require("../controllers/courseControllerMongo");
const multer = require("multer");
const path = require("path");

// Настройка загрузки файлов (такая же, как для PostgreSQL)
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, "uploads/"),
  filename: (req, file, cb) => {
    cb(
      null,
      Date.now() +
        "-" +
        Math.round(Math.random() * 1e9) +
        path.extname(file.originalname),
    );
  },
});
const upload = multer({ storage });

// Маршруты для MongoDB (путь начинается с /api/mongo/courses)
router.get("/", courseControllerMongo.getAllCourses);

router.get("/:id", courseControllerMongo.getCourseById);

router.post("/", upload.single("image"), courseControllerMongo.createCourse);
router.put("/:id", upload.single("image"), courseControllerMongo.updateCourse);
router.delete("/:id", courseControllerMongo.deleteCourse);
router.post("/:id/lessons", courseControllerMongo.addLesson);
router.patch("/:id/lessons/:lessonId", courseControllerMongo.updateLesson);
module.exports = router;
