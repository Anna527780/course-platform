"use strict";
const { Certificate, Enrollment, Course, User, TestAttempt, LessonProgress } = require("../models");

const listMine = async (req, res) => {
  try {
    const certificates = await Certificate.findAll({
      where: { userId: req.user.id },
      include: [{ model: Course, as: "course", attributes: ["id", "title", "imageUrl"] }],
      order: [["issuedAt", "DESC"]],
    });
    res.json({ certificates });
  } catch (error) {
    res.status(500).json({ message: "Не удалось загрузить сертификаты" });
  }
};

const saveNames = async (req, res) => {
  try {
    const certificateNameRu = String(req.body.certificateNameRu || "").trim();
    const certificateNameEn = String(req.body.certificateNameEn || "").trim();
    if (certificateNameRu.length > 160 || certificateNameEn.length > 160) {
      return res.status(400).json({ message: "Имя не должно превышать 160 символов" });
    }
    const user = await User.findByPk(req.user.id);
    await user.update({ certificateNameRu, certificateNameEn });
    res.json({ message: "Данные для сертификатов сохранены", user: { certificateNameRu, certificateNameEn } });
  } catch (error) {
    res.status(500).json({ message: "Не удалось сохранить данные для сертификатов" });
  }
};

const adminList = async (_req, res) => {
  try {
    const certificates = await Certificate.findAll({
      include: [
        { model: User, as: "student", attributes: ["id", "email", "nickname", "avatar"] },
        { model: Course, as: "course", attributes: ["id", "title", "isDeleted"], required: false },
      ],
      order: [["issuedAt", "DESC"]],
    });
    res.json({ certificates });
  } catch (error) {
    res.status(500).json({ message: "Не удалось загрузить реестр сертификатов" });
  }
};

const issue = async (req, res) => {
  try {
    const user = await User.findByPk(req.params.userId);
    const course = await Course.findByPk(req.params.courseId);
    if (!user || !course) return res.status(404).json({ message: "Пользователь или курс не найден" });
    if (course.isDeleted) return res.status(409).json({ message: "Нельзя сформировать сертификат за удалённый курс" });
    const translations = {
      "Основы графического дизайна: от идеи до готового проекта": "Graphic Design Fundamentals: From Idea to Finished Project",
      "JavaScript с нуля: от основ до первых проектов": "JavaScript from Scratch: From Basics to First Projects",
      "Основы Python: программирование с нуля": "Python Fundamentals: Programming from Scratch",
    };
    const courseTitleEn = String(req.body.courseTitleEn || translations[course.title] || course.title || "").trim();
    if (!courseTitleEn || courseTitleEn.length > 255) return res.status(400).json({ message: "Некорректное название курса" });
    if (!user.certificateNameRu.trim() || !user.certificateNameEn.trim()) {
      return res.status(400).json({ message: "Студент должен заполнить имя и фамилию на русском и английском языках" });
    }
    const enrollment = await Enrollment.findOne({ where: { userId: user.id, courseId: course.id, status: "completed" } });
    if (!enrollment) return res.status(409).json({ message: "Курс ещё не завершён студентом" });
    if (!enrollment.certificateRequestedAt) return res.status(409).json({ message: "Сначала преподаватель должен отправить запрос на выдачу сертификата" });
    const existing = await Certificate.findOne({ where: { userId: user.id, courseId: course.id } });
    if (existing) return res.status(409).json({ message: "Сертификат по этому курсу уже сформирован", certificate: existing });

    const [lessonCount, attempts] = await Promise.all([
      LessonProgress.count({ where: { enrollmentId: enrollment.id } }),
      TestAttempt.findAll({ where: { enrollmentId: enrollment.id, passed: true }, attributes: ["testId", "percentage"] }),
    ]);
    const bestByTest = new Map();
    for (const attempt of attempts) bestByTest.set(attempt.testId, Math.max(bestByTest.get(attempt.testId) || 0, Number(attempt.percentage || 0)));
    const passedTestCount = bestByTest.size;
    const scores = [...bestByTest.values()];
    const finalScore = scores.length ? Math.round(scores.reduce((sum, value) => sum + value, 0) / scores.length) : 100;
    const issuedAt = new Date();
    const certificate = await Certificate.create({
      userId: user.id, courseId: course.id, issuedById: req.user.id,
      certificateNumber: "CP-" + issuedAt.getFullYear() + "-" + String(user.id).padStart(5, "0") + "-" + String(course.id).padStart(4, "0"),
      recipientNameRu: user.certificateNameRu, recipientNameEn: user.certificateNameEn,
      courseTitle: course.title, courseTitleEn, completedAt: enrollment.completedAt || issuedAt, issuedAt,
      lessonCount, passedTestCount, finalScore,
    });
    await enrollment.update({ certificateRequestedAt: null });
    const { Notification } = require("../models");
    await Notification.create({
      userId: user.id, type: "certificate", title: "Сертификат готов",
      message: "Администратор сформировал сертификат за курс «" + course.title + "». Два языковых экземпляра доступны в личном кабинете.",
      link: "/profile/certificates",
    });
    res.status(201).json({ message: "Сертификат сформирован и отправлен студенту", certificate });
  } catch (error) {
    if (error.name === "SequelizeUniqueConstraintError") {
      const existing = await Certificate.findOne({ where: { userId: req.params.userId, courseId: req.params.courseId } });
      if (existing) return res.status(409).json({ message: "Сертификат по этому курсу уже сформирован", certificate: existing });
    }
    console.error("Issue certificate error:", error);
    res.status(500).json({ message: "Не удалось сформировать сертификат" });
  }
};

module.exports = { listMine, saveNames, adminList, issue };
