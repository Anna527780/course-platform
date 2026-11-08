const Course = require("../models/CourseMongo");

// GET: получить все курсы из MongoDB
exports.getAllCourses = async (req, res) => {
  try {
    const courses = await Course.find().sort({ createdAt: -1 });
    res.json(courses);
  } catch (error) {
    res
      .status(500)
      .json({ error: "Ошибка при получении курсов", message: error.message });
  }
};

// GET: получить один курс по ID
exports.getCourseById = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) {
      return res.status(404).json({ message: "Курс не найден" });
    }
    res.json(course);
  } catch (error) {
    res
      .status(500)
      .json({ error: "Ошибка при получении курса", message: error.message });
  }
};

// POST: создать курс
exports.createCourse = async (req, res) => {
  try {
    const courseData = { ...req.body };
    if (req.file) {
      courseData.imageUrl = `/uploads/${req.file.filename}`;
    }
    const newCourse = await Course.create(courseData);
    res.status(201).json(newCourse);
  } catch (error) {
    res.status(400).json({ error: "Ошибка валидации", message: error.message });
  }
};

// DELETE: удалить курс
exports.deleteCourse = async (req, res) => {
  try {
    const deleted = await Course.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: "Курс не найден" });
    res.json({ message: "Курс успешно удален", deletedCourse: deleted });
  } catch (error) {
    res
      .status(500)
      .json({ error: "Ошибка при удалении", message: error.message });
  }
};

// PUT: обновить курс
exports.updateCourse = async (req, res) => {
  try {
    const courseData = { ...req.body };
    if (req.file) {
      courseData.imageUrl = `/uploads/${req.file.filename}`;
    }
    const updated = await Course.findByIdAndUpdate(req.params.id, courseData, {
      new: true, // Вернуть обновленный документ
      runValidators: true, // Применить валидацию из схемы
    });
    if (!updated) return res.status(404).json({ message: "Курс не найден" });
    res.json(updated);
  } catch (error) {
    res
      .status(400)
      .json({ error: "Ошибка обновления", message: error.message });
  }
};

// POST: добавить урок в массив lessons (демонстрация $push)
exports.addLesson = async (req, res) => {
  try {
    const { title, duration } = req.body;
    const course = await Course.findByIdAndUpdate(
      req.params.id,
      { $push: { lessons: { title, duration } } }, // $push добавляет элемент в массив
      { new: true, runValidators: true }
    );
    if (!course) return res.status(404).json({ message: "Курс не найден" });
    res.json({ message: "Урок добавлен", course });
  } catch (error) {
    res.status(400).json({ error: "Ошибка добавления урока", message: error.message });
  }
};

// PATCH: обновить конкретный урок в массиве (демонстрация позиционного оператора $)
exports.updateLesson = async (req, res) => {
  try {
    const { lessonId } = req.params; // ID самого урока (у вложенных документов Mongoose автоматически создает _id)
    const { title, duration } = req.body;

    // Используем позиционный оператор $, чтобы обновить именно тот урок, который нашли
    const course = await Course.findOneAndUpdate(
      { _id: req.params.id, "lessons._id": lessonId },
      { 
        $set: { 
          "lessons.$.title": title, 
          "lessons.$.duration": duration 
        } 
      },
      { new: true }
    );

    if (!course) return res.status(404).json({ message: "Курс или урок не найден" });
    res.json({ message: "Урок обновлен", course });
  } catch (error) {
    res.status(400).json({ error: "Ошибка обновления урока", message: error.message });
  }
};
