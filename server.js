const mongoose = require("mongoose");
const { sequelize } = require("./models"); // Импорт Sequelize из папки models
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");
const http = require("http");
const { Server } = require("socket.io");

const app = express();

app.use(cors());
app.use(express.json());
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

const mongoRoutes = require("./routes/mongoRoutes");
app.use("/api/mongo/courses", mongoRoutes);

const courseRoutes = require("./routes/courses");
app.use("/api/courses", courseRoutes);

const authRoutes = require("./routes/auth");
app.use("/api/auth", authRoutes);

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    error: "Что-то пошло не так!",
    message: err.message,
  });
});

// Подключение к MongoDB
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("✅ Подключение к локальной MongoDB успешно"))
  .catch((err) => console.error("❌ Ошибка MongoDB:", err.message));

// Подключение и синхронизация PostgreSQL (Sequelize)
sequelize
  .sync({ alter: true }) // alter: true автоматически обновит таблицы под новые поля
  .then(() => console.log("✅ База данных PostgreSQL синхронизирована"))
  .catch((err) =>
    console.error("❌ Ошибка синхронизации PostgreSQL:", err.message),
  );

const PORT = 3000;

// Создаем HTTP-сервер на основе Express и прикрепляем Socket.IO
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
      `Пользователь вошел в чат курса`,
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

// Запускаем сервер
server.listen(PORT, () => {
  console.log(`🚀 Сервер запущен на порту ${PORT}`);
  console.log(`http://localhost:${PORT}`);
});
