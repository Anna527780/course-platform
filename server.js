require("dotenv").config();
const mongoose = require("mongoose");
const { sequelize } = require("./models");

const express = require("express");
const cors = require("cors");
const path = require("path");
const http = require("http");
const { Server } = require("socket.io");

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
app.use("/api/auth", authRoutes);
app.use("/api/teacher", teacherRoutes);
app.use("/api/teacher/courses/:courseId/tests", teacherTestRoutes);
app.use("/api/student", studentRoutes);

app.use((err, req, res, next) => {
  console.error(err.stack || err);
  if (
    err.name === "MulterError" ||
    err.message?.startsWith("Разрешена загрузка только")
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

io.on("connection", (socket) => {
  console.log("User connected", socket.id);

  socket.broadcast.emit(
    "notification",
    "Новый пользователь присоединился к системе",
  );

  socket.on("join_course", (courseId) => {
    socket.join(`course_${courseId}`);
    console.log(`User ${socket.id} joined room: course_${courseId}`);
    io.to(`course_${courseId}`).emit(
      "notification",
      "Пользователь вошел в чат курса",
    );
  });

  socket.on("leave_course", (courseId) => {
    socket.leave(`course_${courseId}`);
    console.log(`User ${socket.id} left room: course_${courseId}`);
  });

  socket.on("chat message", (data) => {
    io.to(`course_${data.courseId}`).emit("chat message", {
      text: data.text,
      user: data.user,
      time: new Date().toLocaleTimeString(),
    });
  });

  socket.on("disconnect", () => {
    console.log("User disconnected");
    io.emit("notification", "Пользователь покинул систему");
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
