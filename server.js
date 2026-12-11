require("dotenv").config();
const mongoose = require("mongoose");
const { sequelize } = require("./models");

const express = require("express");
const cors = require("cors");
const path = require("path");
const http = require("http");
const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const { Course, Enrollment } = require("./models");

const app = express();

app.use(cors());
app.use(express.json({ limit: "2mb" }));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

const mongoRoutes = require("./routes/mongoRoutes");
app.use("/api/mongo/courses", mongoRoutes);

const courseRoutes = require("./routes/courses");
app.use("/api/courses", courseRoutes);

const lessonRoutes = require("./routes/lessons");
app.use("/api/courses/:courseId/lessons", lessonRoutes);

const authRoutes = require("./routes/auth");
const teacherRoutes = require("./routes/teacher");
const teacherTestRoutes = require("./routes/teacherTests");
const studentRoutes = require("./routes/student");
const adminRoutes = require("./routes/admin");
const notificationRoutes = require("./routes/notifications");
const certificateRoutes = require("./routes/certificates");
const supportRoutes = require("./routes/support");
app.use("/api/auth", authRoutes);
app.use("/api/teacher", teacherRoutes);
app.use("/api/teacher/courses/:courseId/tests", teacherTestRoutes);
app.use("/api/student", studentRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/certificates", certificateRoutes);
app.use("/api/support", supportRoutes);

app.use((err, req, res, next) => {
  console.error(err.stack || err);
  if (err.name === "MulterError" && err.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({ message: "Файл слишком большой. Проверьте допустимый размер и попробуйте ещё раз." });
  }
  if (
    err.name === "MulterError" ||
    err.message?.startsWith("Разрешена загрузка только") ||
    err.message?.startsWith("Для обложки курса")
  ) {
    return res.status(400).json({ message: err.message });
  }
  res.status(500).json({
    error: "Что-то пошло не так!",
    message: err.message,
  });
});

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("✅ Подключение к локальной MongoDB успешно"))
  .catch((err) => console.error("❌ Ошибка MongoDB:", err.message));

const PORT = process.env.PORT || 3000;

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});

io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  if (!token) return next(new Error("Требуется авторизация"));
  jwt.verify(token, process.env.JWT_SECRET, (error, decoded) => {
    if (error) return next(new Error("Недействительный токен"));
    socket.user = decoded;
    next();
  });
});

io.on("connection", (socket) => {
  console.log("Authorized chat connection", socket.user.id);

  socket.on("join_course", async (courseId, acknowledge = () => {}) => {
    try {
      const id = Number(courseId);
      const course = await Course.findByPk(id);
      if (!course || course.isDeleted) return acknowledge({ ok: false, message: "Курс не найден или удалён" });

      const isInstructor = socket.user.role === "admin" ||
        (socket.user.role === "teacher" && course.createdById === socket.user.id);
      const enrollment = isInstructor ? true : await Enrollment.findOne({
        where: { userId: socket.user.id, courseId: id, status: ["active", "completed"] },
      });
      if (!isInstructor && !enrollment) {
        return acknowledge({ ok: false, message: "Чат доступен только участникам курса и преподавателю" });
      }

      socket.join(`course_${id}`);
      socket.data.courseRooms = socket.data.courseRooms || new Set();
      socket.data.courseRooms.add(id);
      acknowledge({ ok: true });
    } catch (error) {
      console.error("Chat access error:", error);
      acknowledge({ ok: false, message: "Не удалось проверить доступ к чату" });
    }
  });

  socket.on("leave_course", (courseId) => {
    const id = Number(courseId);
    socket.leave(`course_${id}`);
    socket.data.courseRooms?.delete(id);
  });

  socket.on("chat message", (data = {}) => {
    const courseId = Number(data.courseId);
    const text = String(data.text || "").trim();
    if (!socket.data.courseRooms?.has(courseId) || !text || text.length > 2000) return;
    io.to(`course_${courseId}`).emit("chat message", {
      text,
      user: socket.user.email,
      time: new Date().toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }),
    });
  });

  socket.on("disconnect", () => {
    console.log("Chat user disconnected", socket.user.id);
  });
});

const startServer = async () => {
  try {
    await sequelize.authenticate();
    await sequelize.sync({ alter: true });
    console.log("✅ База данных PostgreSQL синхронизирована");
    server.listen(PORT, () => {
      console.log(`Сервер запущен на порту ${PORT}`);
      console.log(`http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("❌ Не удалось запустить сервер:", error);
    process.exit(1);
  }
};

startServer();
