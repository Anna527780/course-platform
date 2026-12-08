const { Course } = require("../models");
const multer = require("multer");
const path = require("path");

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "uploads/");
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});
const upload = multer({ storage: storage });

const getAllCourses = async (req, res) => {
  try {
    const courses = await Course.findAll();
    res.json(courses);
  } catch (error) {
    res.status(500).json({
      error: "Ошибка при получении курсов",
      message: error.message,
    });
  }
};

const getCourseById = async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    const course = await Course.findByPk(id);

    if (!course) {
      return res.status(404).json({
        error: "Курс не найден",
        message: `Курс с ID ${id} не существует`,
      });
    }

    res.json(course);
  } catch (error) {
    res.status(500).json({
      error: "Ошибка при получении курса",
      message: error.message,
    });
  }
};

const createCourse = async (req, res) => {
  try {
    const { title, description } = req.body;

    if (!title || !description) {
      return res.status(400).json({
        error: "Неверные данные",
        message: "Название и описание курса обязательны",
      });
    }

    const courseData = {
      title,
      description,
      category: req.body.category,
      duration: req.body.duration,
      level: req.body.level,
      price: req.body.price,
      lessons: req.body.lessons,
      isPublished: req.body.isPublished === "true" || req.body.isPublished === true,
      createdById: req.user.id,
    };

    if (req.file) {
      courseData.imageUrl = `/uploads/${req.file.filename}`;
    }

    const newCourse = await Course.create(courseData);
    res.status(201).json(newCourse);
  } catch (error) {
    res.status(500).json({
      error: "Ошибка при создании курса",
      message: error.message,
    });
  }
};

const updateCourse = async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    const course = req.course || await Course.findByPk(id);

    if (!course) {
      return res.status(404).json({
        error: "Курс не найден",
        message: `Курс с ID ${id} не существует`,
      });
    }

    const { title, description } = req.body;
    if (!title || !description) {
      return res.status(400).json({
        error: "Неверные данные",
        message: "Название и описание курса обязательны",
      });
    }

    const courseData = {
      title,
      description,
      category: req.body.category,
      duration: req.body.duration,
      level: req.body.level,
      price: req.body.price,
      lessons: req.body.lessons,
      isPublished: req.body.isPublished === "true" || req.body.isPublished === true,
    };

    if (req.file) {
      courseData.imageUrl = `/uploads/${req.file.filename}`;
    }

    await course.update(courseData);
    res.json(course);
  } catch (error) {
    res.status(500).json({
      error: "Ошибка при обновлении курса",
      message: error.message,
    });
  }
};

const deleteCourse = async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    const course = req.course || await Course.findByPk(id);

    if (!course) {
      return res.status(404).json({
        error: "Курс не найден",
        message: `Курс с ID ${id} не существует`,
      });
    }

    await course.destroy();
    res.json({
      message: "Курс успешно удален",
      deletedCourse: course,
    });
  } catch (error) {
    res.status(500).json({
      error: "Ошибка при удалении курса",
      message: error.message,
    });
  }
};

const updateProgress = async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    const course = await Course.findByPk(id);

    if (!course) {
      return res.status(404).json({
        error: "Курс не найден",
        message: `Курс с ID ${id} не существует`,
      });
    }

    const { progress } = req.body;
    if (progress === undefined || !Number.isFinite(Number(progress)) || progress < 0 || progress > 100) {
      return res.status(400).json({
        error: "Неверные данные",
        message: "Прогресс должен быть числом от 0 до 100",
      });
    }

    course.progress = Number(progress);
    await course.save();
    res.json(course);
  } catch (error) {
    res.status(500).json({
      error: "Ошибка при обновлении прогресса",
      message: error.message,
    });
  }
};

module.exports = {
  upload,
  getAllCourses,
  getCourseById,
  createCourse,
  updateCourse,
  deleteCourse,
  updateProgress,
};
