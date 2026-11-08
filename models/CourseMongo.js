const mongoose = require("mongoose");

const courseSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Название курса обязательно"],
      trim: true,
    },
    description: {
      type: String,
      default: "Описание отсутствует",
    },
    category: {
      type: String,
      default: "Без категории",
    },
    level: {
      type: String,
      enum: ["Начальный", "Средний", "Продвинутый"], // Валидация на уровне БД
      default: "Начальный",
    },
    price: {
      type: Number,
      default: 0,
      min: [0, "Цена не может быть отрицательной"],
    },
    duration: {
      type: String,
      default: "Не указано",
    },
    imageUrl: {
      type: String,
      default: null,
    },
    // Документная фишка MongoDB: вложенный массив (например, список уроков)
    lessons: [
      {
        title: String,
        duration: Number,
      },
    ],
  },
  { timestamps: true }, // Автоматически добавляет createdAt и updatedAt
);

module.exports = mongoose.model("Course", courseSchema);
