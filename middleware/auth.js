const jwt = require("jsonwebtoken");
const { Course } = require("../models");

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({
      error: "Доступ запрещён",
      message: "Токен не предоставлен",
    });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
    if (err) {
      return res.status(403).json({
        error: "Доступ запрещён",
        message: "Неверный или истёкший токен",
      });
    }

    req.user = decoded;
    next();
  });
};

const optionalAuthenticateToken = (req, res, next) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];
  if (!token) return next();
  jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
    if (err) return res.status(403).json({ error: "Доступ запрещён", message: "Неверный или истёкший токен" });
    req.user = decoded;
    next();
  });
};

const isAdmin = (req, res, next) => {
  if (req.user.role !== "admin") {
    return res.status(403).json({
      error: "Доступ запрещён",
      message: "Требуются права администратора",
    });
  }
  next();
};

const isTeacherOrAdmin = (req, res, next) => {
  if (!["admin", "teacher"].includes(req.user.role)) {
    return res.status(403).json({
      error: "Доступ запрещён",
      message: "Создавать учебные материалы могут только преподаватели и администраторы",
    });
  }
  next();
};

const canManageCourse = async (req, res, next) => {
  try {
    if (req.user.role === "admin") return next();

    if (req.user.role !== "teacher") {
      return res.status(403).json({
        error: "Доступ запрещён",
        message: "Недостаточно прав для управления курсом",
      });
    }

    const course = await Course.findByPk(req.params.id);
    if (!course) {
      return res.status(404).json({ message: "Курс не найден" });
    }

    if (course.createdById !== req.user.id) {
      return res.status(403).json({
        error: "Доступ запрещён",
        message: "Преподаватель может управлять только собственными курсами",
      });
    }

    req.course = course;
    next();
  } catch (error) {
    res.status(500).json({
      error: "Ошибка проверки прав доступа",
      message: error.message,
    });
  }
};

module.exports = {
  authenticateToken,
  optionalAuthenticateToken,
  isAdmin,
  isTeacherOrAdmin,
  canManageCourse,
};
