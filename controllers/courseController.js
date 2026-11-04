const { Course } = require("../models");
const multer = require("multer");
const path = require("path");

// Настройка хранилища для загружаемых файлов
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "uploads/"); // Файлы будут сохраняться в папку uploads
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
    const id = parseInt(req.params.id);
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

    const courseData = { ...req.body };

    // Если файл загружен, сохраняем путь к нему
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
    const id = parseInt(req.params.id);
    const course = await Course.findByPk(id);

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

    const courseData = { ...req.body };

    // Если загружен новый файл, обновляем картинку
    if (req.file) {
      courseData.imageUrl = `/uploads/${req.file.filename}`;
    }

    await Course.update(courseData, { where: { id } });
    const updatedCourse = await Course.findByPk(id);
    res.json(updatedCourse);
  } catch (error) {
    res.status(500).json({
      error: "Ошибка при обновлении курса",
      message: error.message,
    });
  }
};

const deleteCourse = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const course = await Course.findByPk(id);

    if (!course) {
      return res.status(404).json({
        error: "Курс не найден",
        message: `Курс с ID ${id} не существует`,
      });
    }

    await Course.destroy({ where: { id } });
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
    const id = parseInt(req.params.id);
    const course = await Course.findByPk(id);

    if (!course) {
      return res.status(404).json({
        error: "Курс не найден",
        message: `Курс с ID ${id} не существует`,
      });
    }

    const { progress } = req.body;

    if (progress === undefined || progress < 0 || progress > 100) {
      return res.status(400).json({
        error: "Неверные данные",
        message: "Прогресс должен быть числом от 0 до 100",
      });
    }

    course.progress = progress;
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
