const { Course, User, Notification, Enrollment } = require("../models");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const uploadsDirectory = path.resolve(__dirname, "../uploads");
fs.mkdirSync(uploadsDirectory, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDirectory),
  filename: (_req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${crypto.randomBytes(8).toString("hex")}${extension}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!allowed.includes(file.mimetype)) {
      return cb(new Error("Для обложки курса выберите изображение JPG, PNG, WEBP или GIF."));
    }
    cb(null, true);
  },
});

const getAllCourses = async (req, res) => {
  try {
    const where = req.user?.role === "admin" ? { isDeleted: false } : { isPublished: true, isDeleted: false };
    const courses = await Course.findAll({ where, order: [["createdAt", "DESC"]] });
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

    if (!course || course.isDeleted || (!course.isPublished && req.user?.role !== "admin" &&
      !(req.user?.role === "teacher" && Number(course.createdById) === Number(req.user.id)))) {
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

    if (req.body.contentStatus !== undefined && !["in_progress", "complete"].includes(req.body.contentStatus)) {
      return res.status(400).json({ message: "Недопустимый статус готовности курса" });
    }
    const courseData = {
      ...(req.body.contentStatus !== undefined ? { contentStatus: req.body.contentStatus } : {}),
      title,
      description,
      category: req.body.category,
      duration: req.body.duration,
      level: req.body.level,
      price: req.body.price,
      lessons: req.body.lessons,
      isPublished: req.user.role === "admin" && (req.body.isPublished === "true" || req.body.isPublished === true),
      reviewStatus: req.user.role === "admin" ? "approved" : "pending",
      moderationComment: null,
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

    if (req.body.contentStatus !== undefined && !["in_progress", "complete"].includes(req.body.contentStatus)) {
      return res.status(400).json({ message: "Недопустимый статус готовности курса" });
    }
    const courseData = {
      ...(req.body.contentStatus !== undefined ? { contentStatus: req.body.contentStatus } : {}),
      title,
      description,
      category: req.body.category,
      duration: req.body.duration,
      level: req.body.level,
      price: req.body.price,
      lessons: req.body.lessons,
      isPublished: req.user.role === "admin" && (req.body.isPublished === "true" || req.body.isPublished === true),
      reviewStatus: req.user.role === "admin" ? "approved" : "pending",
      moderationComment: null,
    };

    if (req.file) {
      courseData.imageUrl = `/uploads/${req.file.filename}`;
    }

    await course.update(courseData);
    res.json({ ...course.toJSON(), message: req.user.role === "admin" ? "Курс обновлён" : "Изменения отправлены на модерацию" });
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

    if (!course || course.isDeleted) {
      return res.status(404).json({ error: "Курс не найден", message: `Курс с ID ${id} не существует` });
    }

    const reason = String(req.body?.reason || "").trim().slice(0, 2000);
    if (!reason) {
      return res.status(400).json({ message: "Укажите причину удаления курса" });
    }

    if (req.user.role === "admin") {
      const enrollments = await Enrollment.findAll({
        where: { courseId: course.id, status: ["active", "completed"] },
        attributes: ["userId"],
      });
      await course.update({
        isDeleted: true,
        isPublished: false,
        deletionRequestStatus: "approved",
        deletionReason: reason,
      });
      const notifications = enrollments.map(({ userId }) => ({
        userId,
        type: "course",
        title: "Курс удалён",
        message: `[course:${course.id}:deleted] Курс «${course.title}» удалён с платформы администратором. Причина: ${reason}`,
        link: "/my-courses",
      }));
      if (course.createdById && course.createdById !== req.user.id) {
        notifications.push({
          userId: course.createdById,
          type: "moderation",
          title: "Ваш курс удалён администратором",
          message: `Администратор удалил курс «${course.title}». Причина: ${reason}`,
          link: "/teacher",
        });
      }
      if (notifications.length) await Notification.bulkCreate(notifications);
      return res.json({ message: "Курс удалён с платформы. Студенты уведомлены.", deletedCourse: course });
    }

    if (course.deletionRequestStatus === "pending") {
      return res.status(409).json({ message: "Запрос на удаление этого курса уже отправлен администратору" });
    }

    await course.update({ deletionRequestStatus: "pending", deletionReason: reason });
    const admins = await User.findAll({ where: { role: "admin" }, attributes: ["id"] });
    if (admins.length) {
      await Notification.bulkCreate(admins.map(admin => ({
        userId: admin.id,
        type: "moderation",
        title: "Запрос на удаление курса",
        message: `Преподаватель ${req.user.email || "ID " + req.user.id} просит удалить курс «${course.title}». Причина: ${reason}`,
        link: "/admin",
      })));
    }
    res.json({ message: "Запрос на удаление отправлен администратору. Курс останется доступен до принятия решения.", course });
  } catch (error) {
    res.status(500).json({ error: "Ошибка при удалении курса", message: error.message });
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
