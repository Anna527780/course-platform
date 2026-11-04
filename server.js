require("dotenv").config();

const express = require("express");
const cors = require("cors"); // Перенесено наверх
const app = express();

app.use(cors()); // Теперь используется после импорта
app.use(express.json());

const path = require("path");
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

const courseRoutes = require("./routes/courses");
app.use("/api/courses", courseRoutes);

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    error: "Что-то пошло не так!",
    message: err.message,
  });
});

const authRoutes = require("./routes/auth");
app.use("/api/auth", authRoutes);

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`Сервер запущен на порту ${PORT}`);
  console.log(`http://localhost:${PORT}`);
});
