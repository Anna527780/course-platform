"use strict";

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const multer = require("multer");
const { Course, Lesson, Test, Enrollment, Notification } = require("../models");

const uploadsDirectory = path.resolve(__dirname, "../uploads");
fs.mkdirSync(uploadsDirectory, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => callback(null, uploadsDirectory),
  filename: (_req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    callback(null, `${Date.now()}-${crypto.randomBytes(8).toString("hex")}${extension}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024, files: 12 },
  fileFilter: (_req, file, callback) => {
    const allowedImages = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    const allowedVideos = ["video/mp4", "video/webm", "video/ogg"];
    const isImage = ["image", "inlineImages"].includes(file.fieldname) && allowedImages.includes(file.mimetype);
    const isVideo = file.fieldname === "video" && allowedVideos.includes(file.mimetype);
    if (!isImage && !isVideo) {
      return callback(new Error("Разрешена загрузка только изображений и видеофайлов"));
    }
    callback(null, true);
  },
}).fields([
  { name: "image", maxCount: 1 },
  { name: "inlineImages", maxCount: 10 },
  { name: "video", maxCount: 1 },
]);

const validateUploadedFiles = (req, res, next) => {
  const files = Object.values(req.files || {}).flat();
  const oversizedImage = files.find((file) =>
    ["image", "inlineImages"].includes(file.fieldname) && file.size > 10 * 1024 * 1024
  );
  if (!oversizedImage) return next();

  Promise.all(files.map((file) => fs.promises.unlink(file.path).catch(() => {})))
    .then(() => res.status(413).json({ message: "Размер каждого изображения не должен превышать 10 МБ." }))
    .catch(next);
};

const parseBoolean = (value, fallback = false) => {
  if (value === undefined) return fallback;
  return value === true || value === "true";
};

const canManage = (course, user) =>
  user.role === "admin" ||
  (user.role === "teacher" && Number(course.createdById) === Number(user.id));

const getCourseForRequest = async (courseId) => {
  const id = Number.parseInt(courseId, 10);
  if (!Number.isInteger(id) || id <= 0) return null;
  return Course.findOne({ where: { id, isDeleted: false } });
};

const getLessons = async (req, res) => {
  try {
    const course = await getCourseForRequest(req.params.courseId);
    if (!course) return res.status(404).json({ message: "Курс не найден" });

    const canEdit = canManage(course, req.user);
    if (!canEdit) {
      if (!course.isPublished) return res.status(404).json({ message: "Курс ещё не опубликован" });
      const enrollment = await Enrollment.findOne({
        where: { userId: req.user.id, courseId: course.id, status: ["active", "completed"] },
      });
      if (!enrollment) {
        return res.status(403).json({ message: "Запишитесь на курс, чтобы открыть учебные материалы." });
      }
    }

    const lessons = await Lesson.findAll({
      where: {
        courseId: course.id,
        isDeleted: false,
        ...(canEdit ? {} : { isPublished: true }),
      },
      attributes: ["id", "courseId", "title", "textContent", "imageUrl", "inlineImages", "videoUrl", "position", "isPublished", "reviewStatus", "moderationComment", "deletionRequestStatus", "deletionReason", "createdAt", "updatedAt"],
      order: [["position", "ASC"], ["id", "ASC"]],
    });

    res.json({ course: { id: course.id, title: course.title, imageUrl: course.imageUrl }, lessons });
  } catch (error) {
    res.status(500).json({ message: "Не удалось загрузить уроки", error: error.message });
  }
};

const createLesson = async (req, res) => {
  try {
    const course = await getCourseForRequest(req.params.courseId);
    if (!course) return res.status(404).json({ message: "Курс не найден" });
    if (!canManage(course, req.user)) {
      return res.status(403).json({ message: "Управлять уроками могут только автор курса и администратор" });
    }

    const { title, textContent = "", videoUrl = "" } = req.body;
    const position = Number(req.body.position || 1);
    const image = req.files?.image?.[0];
    const video = req.files?.video?.[0];

    if (!title || !title.trim()) {
      return res.status(400).json({ message: "Укажите название урока" });
    }
    if (!Number.isInteger(position) || position < 1) {
      return res.status(400).json({ message: "Позиция урока должна быть положительным целым числом" });
    }
    if (!textContent.trim() && !image && !(req.files?.inlineImages || []).length && !video && !videoUrl.trim()) {
      return res.status(400).json({ message: "Добавьте текст, изображение или видео в урок" });
    }
    if (videoUrl && !/^https?:\/\//i.test(videoUrl)) {
      return res.status(400).json({ message: "Ссылка на видео должна начинаться с http:// или https://" });
    }

    const lesson = await Lesson.create({
      courseId: course.id,
      title: title.trim(),
      textContent: textContent.trim(),
      imageUrl: image ? `/uploads/${image.filename}` : null,
      inlineImages: (req.files?.inlineImages || []).map((file) => `/uploads/${file.filename}`),
      videoUrl: video ? `/uploads/${video.filename}` : (videoUrl.trim() || null),
      position,
      isPublished: req.user.role === "admin" && parseBoolean(req.body.isPublished),
      reviewStatus: req.user.role === "admin" ? "approved" : "pending",
      moderationComment: null,
    });

    res.status(201).json({ message: "Урок создан", lesson });
  } catch (error) {
    if (error.name === "SequelizeUniqueConstraintError") {
      return res.status(409).json({ message: "Урок с такой позицией уже существует. Измените номер позиции." });
    }
    res.status(500).json({ message: "Не удалось создать урок", error: error.message });
  }
};

const updateLesson = async (req, res) => {
  try {
    const course = await getCourseForRequest(req.params.courseId);
    if (!course) return res.status(404).json({ message: "Курс не найден" });
    if (!canManage(course, req.user)) {
      return res.status(403).json({ message: "Управлять уроками могут только автор курса и администратор" });
    }

    const lesson = await Lesson.findOne({
      where: { id: req.params.lessonId, courseId: course.id, isDeleted: false },
    });
    if (!lesson) return res.status(404).json({ message: "Урок не найден" });
    if (lesson.deletionRequestStatus === "pending") return res.status(409).json({ message: "Нельзя редактировать урок, пока администратор рассматривает запрос на удаление" });

    const { title, textContent, videoUrl } = req.body;
    const nextTitle = title === undefined ? lesson.title : title.trim();
    const nextText = textContent === undefined ? lesson.textContent : textContent.trim();
    const nextVideoUrl =
      videoUrl === undefined || videoUrl.trim() === ""
        ? lesson.videoUrl
        : videoUrl.trim();
    const image = req.files?.image?.[0];
    const video = req.files?.video?.[0];

    if (!nextTitle) return res.status(400).json({ message: "Название урока не может быть пустым" });
    if (nextVideoUrl && !nextVideoUrl.startsWith("/uploads/") && !/^https?:\/\//i.test(nextVideoUrl)) {
      return res.status(400).json({ message: "Укажите корректную ссылку на видео" });
    }

    const nextImageUrl = image ? `/uploads/${image.filename}` : (parseBoolean(req.body.removeImage) ? null : lesson.imageUrl);
    const addedInlineImages = (req.files?.inlineImages || []).map((file) => `/uploads/${file.filename}`);
    const nextInlineImages = [...(lesson.inlineImages || []), ...addedInlineImages];
    const nextStoredVideo = video ? `/uploads/${video.filename}` : (parseBoolean(req.body.removeVideo) ? null : nextVideoUrl);

    if (!nextText && !nextImageUrl && !nextInlineImages.length && !nextStoredVideo) {
      return res.status(400).json({ message: "В уроке должен остаться текст, изображение или видео" });
    }

    const position = req.body.position === undefined ? lesson.position : Number(req.body.position);
    if (!Number.isInteger(position) || position < 1) {
      return res.status(400).json({ message: "Позиция урока должна быть положительным целым числом" });
    }

    await lesson.update({
      title: nextTitle,
      textContent: nextText,
      imageUrl: nextImageUrl,
      inlineImages: nextInlineImages,
      videoUrl: nextStoredVideo,
      position,
      isPublished: req.user.role === "admin" && parseBoolean(req.body.isPublished, lesson.isPublished),
      reviewStatus: req.user.role === "admin" ? "approved" : "pending",
      moderationComment: null,
      deletionRequestStatus: null,
      deletionReason: null,
    });

    res.json({ message: "Урок обновлён", lesson });
  } catch (error) {
    if (error.name === "SequelizeUniqueConstraintError") {
      return res.status(409).json({ message: "Урок с такой позицией уже существует. Измените номер позиции." });
    }
    res.status(500).json({ message: "Не удалось обновить урок", error: error.message });
  }
};

const deleteLesson = async (req, res) => {
  try {
    const course = await getCourseForRequest(req.params.courseId);
    if (!course) return res.status(404).json({ message: "Курс не найден" });
    if (!canManage(course, req.user)) {
      return res.status(403).json({ message: "Управлять уроками могут только автор курса и администратор" });
    }

    const lesson = await Lesson.findOne({
      where: { id: req.params.lessonId, courseId: course.id, isDeleted: false },
    });
    if (!lesson) return res.status(404).json({ message: "Урок не найден" });

    const reason = String(req.body?.reason || "").trim().slice(0, 2000);
    if (!reason) return res.status(400).json({ message: "Укажите причину удаления урока" });

    if (req.user.role !== "admin") {
      if (lesson.deletionRequestStatus === "pending") {
        return res.status(409).json({ message: "Запрос на удаление этого урока уже отправлен администратору" });
      }
      await lesson.update({ deletionRequestStatus: "pending", deletionReason: reason });
      return res.json({ message: "Запрос на удаление урока отправлен администратору. Урок пока доступен студентам.", lesson });
    }

    const enrollments = await Enrollment.findAll({
      where: { courseId: course.id, status: ["active", "completed"] },
      attributes: ["userId"],
    });
    const linkedTests = await Test.findAll({
      where: { lessonId: lesson.id, courseId: course.id, isDeleted: false },
    });
    await lesson.update({ isDeleted: true, isPublished: false, deletionRequestStatus: "approved", deletionReason: reason });
    if (linkedTests.length) {
      await Test.update(
        { isDeleted: true, isPublished: false, deletionRequestStatus: "approved", deletionReason: reason },
        { where: { id: linkedTests.map((test) => test.id) } },
      );
    }

    const notifications = enrollments.map(({ userId }) => ({
      userId,
      type: "course",
      title: "Урок удалён",
      message: `Урок «${lesson.title}» из курса «${course.title}» больше недоступен. Причина: ${reason}${linkedTests.length ? " Вместе с уроком удалён привязанный тест." : ""}`,
      link: "/my-courses",
    }));
    if (course.createdById && course.createdById !== req.user.id) notifications.push({
      userId: course.createdById,
      type: "moderation",
      title: "Урок удалён администратором",
      message: `Администратор удалил урок «${lesson.title}». Причина: ${reason}`,
      link: `/courses/${course.id}`,
    });
    if (notifications.length) await Notification.bulkCreate(notifications);
    res.json({
      message: "Урок удалён. История обучения и попытки по тестам сохранены.",
      deletedTests: linkedTests.length,
    });
  } catch (error) {
    res.status(500).json({ message: "Не удалось удалить урок", error: error.message });
  }
};

module.exports = { upload, validateUploadedFiles, getLessons, createLesson, updateLesson, deleteLesson };
