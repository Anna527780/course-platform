const mongoose = require("mongoose");
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();

// 1. СНАЧАЛА подключаем middleware
app.use(cors());
app.use(express.json());
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// 2. ПОТОМ подключаем маршруты
const mongoRoutes = require("./routes/mongoRoutes");
app.use("/api/mongo/courses", mongoRoutes);

const courseRoutes = require("./routes/courses");
app.use("/api/courses", courseRoutes);

const authRoutes = require("./routes/auth");
app.use("/api/auth", authRoutes);

// 3. Обработчик ошибок
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    error: "Что-то пошло не так!",
    message: err.message,
  });
});

// 4. Подключение к локальной MongoDB
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("✅ Подключение к локальной MongoDB успешно"))
  .catch((err) => console.error("❌ Ошибка MongoDB:", err.message));

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`Сервер запущен на порту ${PORT}`);
  console.log(`http://localhost:${PORT}`);
});
