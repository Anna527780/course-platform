const { Course, Lesson, Test, User, Question, AnswerOption } = require("../models");

const pendingContent = async (_req, res) => {
  try {
    const [courses, lessons, tests] = await Promise.all([
      Course.findAll({
        where: { reviewStatus: "pending" },
        include: [{ model: User, as: "creator", attributes: ["id", "email", "nickname"] }],
        order: [["updatedAt", "DESC"]],
      }),
      Lesson.findAll({
        where: { reviewStatus: "pending" },
        include: [{
          model: Course,
          as: "course",
          attributes: ["id", "title", "createdById"],
          include: [{ model: User, as: "creator", attributes: ["id", "email", "nickname"] }],
        }],
        order: [["updatedAt", "DESC"]],
      }),
      Test.findAll({
        where: { reviewStatus: "pending" },
        include: [
          {
            model: Course,
            as: "course",
            attributes: ["id", "title", "createdById"],
            include: [{ model: User, as: "creator", attributes: ["id", "email", "nickname"] }],
          },
          { model: Question, as: "questions", include: [{ model: AnswerOption, as: "options" }] },
        ],
        order: [["updatedAt", "DESC"]],
      }),
    ]);
    res.json({ courses, lessons, tests, total: courses.length + lessons.length + tests.length });
  } catch (error) {
    res.status(500).json({ message: "Не удалось загрузить очередь модерации", error: error.message });
  }
};

const reviewContent = async (req, res) => {
  try {
    const { type, id } = req.params;
    const { decision, comment = "" } = req.body || {};
    const models = { courses: Course, lessons: Lesson, tests: Test };
    const Model = models[type];
    if (!Model) return res.status(400).json({ message: "Неизвестный тип материала" });
    if (!["approve", "reject"].includes(decision)) {
      return res.status(400).json({ message: "Выберите решение: одобрить или отклонить" });
    }
    if (decision === "reject" && !String(comment).trim()) {
      return res.status(400).json({ message: "Укажите причину отклонения" });
    }
    const item = await Model.findByPk(id);
    if (!item) return res.status(404).json({ message: "Материал не найден" });
    if (item.reviewStatus !== "pending") {
      return res.status(409).json({ message: "Материал уже рассмотрен или не ожидает проверки" });
    }
    await item.update({
      reviewStatus: decision === "approve" ? "approved" : "rejected",
      isPublished: decision === "approve",
      moderationComment: decision === "reject" ? String(comment).trim().slice(0, 2000) : null,
    });
    res.json({
      message: decision === "approve" ? "Материал одобрен и опубликован" : "Материал отклонён",
      item,
    });
  } catch (error) {
    res.status(500).json({ message: "Не удалось сохранить решение модерации", error: error.message });
  }
};

module.exports = { pendingContent, reviewContent };
