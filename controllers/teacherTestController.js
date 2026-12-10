const { Course, Lesson, Test, Question, AnswerOption, TestAttempt, Enrollment, Notification } = require("../models");

const findManageableCourse = async (courseId, user) => {
  const course = await Course.findByPk(courseId);
  if (!course || course.isDeleted) return { error: "Курс не найден", status: 404 };
  if (user.role !== "admin" && Number(course.createdById) !== Number(user.id)) {
    return { error: "Вы можете управлять тестами только в собственных курсах", status: 403 };
  }
  return { course };
};

const testInclude = [{ model: Question, as: "questions", include: [{ model: AnswerOption, as: "options" }] }];

const listTests = async (req, res) => {
  try {
    const access = await findManageableCourse(req.params.courseId, req.user);
    if (access.error) return res.status(access.status).json({ message: access.error });
    const tests = await Test.findAll({ where: { courseId: access.course.id, isDeleted: false }, include: testInclude, order: [["createdAt", "DESC"], [{ model: Question, as: "questions" }, "position", "ASC"]] });
    res.json({ course: { id: access.course.id, title: access.course.title }, tests });
  } catch (error) {
    res.status(500).json({ message: "Не удалось загрузить тесты", error: error.message });
  }
};

const validateQuestions = (questions) => {
  if (!Array.isArray(questions) || !questions.length) return "Добавьте хотя бы один вопрос";
  for (const [index, question] of questions.entries()) {
    if (!question.text?.trim()) return `Заполните текст вопроса №${index + 1}`;
    if (!["single", "multiple"].includes(question.type)) return `Некорректный тип вопроса №${index + 1}`;
    if (!Array.isArray(question.options) || question.options.length < 2) return `У вопроса №${index + 1} должно быть минимум два варианта ответа`;
    if (question.options.some((option) => !option.text?.trim())) return `Заполните все варианты ответа в вопросе №${index + 1}`;
    const correct = question.options.filter((option) => option.isCorrect);
    if (!correct.length) return `Отметьте правильный ответ в вопросе №${index + 1}`;
    if (question.type === "single" && correct.length !== 1) return `В вопросе №${index + 1} должен быть только один правильный ответ`;
  }
  return null;
};

const saveTest = async (req, res) => {
  const transaction = await Test.sequelize.transaction();
  try {
    const access = await findManageableCourse(req.params.courseId, req.user);
    if (access.error) {
      await transaction.rollback();
      return res.status(access.status).json({ message: access.error });
    }
    const { title, description = "", passingScore = 60, maxAttempts = null, isPublished = false, questions } = req.body;
    const lessonId = req.body.lessonId === null || req.body.lessonId === "" || req.body.lessonId === undefined ? null : Number(req.body.lessonId);
    if (lessonId !== null) {
      const lesson = await Lesson.findOne({ where: { id: lessonId, courseId: access.course.id, isDeleted: false }, transaction });
      if (!lesson) {
        await transaction.rollback();
        return res.status(400).json({ message: "Выбранный урок не относится к этому курсу" });
      }
    }
    if (!title?.trim()) {
      await transaction.rollback();
      return res.status(400).json({ message: "Укажите название теста" });
    }
    const validationError = validateQuestions(questions);
    if (validationError) {
      await transaction.rollback();
      return res.status(400).json({ message: validationError });
    }
    const score = Number(passingScore);
    if (!Number.isFinite(score) || score < 0 || score > 100) {
      await transaction.rollback();
      return res.status(400).json({ message: "Порог прохождения должен быть от 0 до 100%" });
    }

    let test;
    if (req.params.testId) {
      const existingAttempts = await TestAttempt.count({ where: { testId: req.params.testId }, transaction });
      if (existingAttempts > 0) {
        await transaction.rollback();
        return res.status(409).json({ message: "Нельзя изменять тест после того, как студенты начали его проходить: история результатов должна сохраниться." });
      }
      test = await Test.findOne({ where: { id: req.params.testId, courseId: access.course.id, isDeleted: false }, transaction });
      if (!test) {
        await transaction.rollback();
        return res.status(404).json({ message: "Тест не найден" });
      }
      if (test.deletionRequestStatus === "pending") {
        await transaction.rollback();
        return res.status(409).json({ message: "Нельзя редактировать тест, пока администратор рассматривает запрос на удаление" });
      }
      await test.update({ lessonId, title: title.trim(), description, passingScore: score, maxAttempts: maxAttempts ? Number(maxAttempts) : null, isPublished: req.user.role === "admin" && isPublished === true, reviewStatus: req.user.role === "admin" ? "approved" : "pending", moderationComment: null, deletionRequestStatus: null, deletionReason: null }, { transaction });
      const oldQuestions = await Question.findAll({ where: { testId: test.id }, attributes: ["id"], transaction });
      const ids = oldQuestions.map((item) => item.id);
      if (ids.length) await AnswerOption.destroy({ where: { questionId: ids }, transaction });
      await Question.destroy({ where: { testId: test.id }, transaction });
    } else {
      test = await Test.create({ courseId: access.course.id, lessonId, title: title.trim(), description, passingScore: score, maxAttempts: maxAttempts ? Number(maxAttempts) : null, isPublished: req.user.role === "admin" && isPublished === true, reviewStatus: req.user.role === "admin" ? "approved" : "pending", moderationComment: null }, { transaction });
    }

    for (const [index, item] of questions.entries()) {
      const question = await Question.create({ testId: test.id, text: item.text.trim(), type: item.type, points: Number(item.points) > 0 ? Number(item.points) : 1, position: index + 1 }, { transaction });
      await AnswerOption.bulkCreate(item.options.map((option, optionIndex) => ({
        questionId: question.id,
        text: option.text.trim(),
        isCorrect: option.isCorrect === true,
        position: optionIndex + 1,
      })), { transaction });
    }
    await transaction.commit();
    const saved = await Test.findByPk(test.id, { include: testInclude });
    res.status(req.params.testId ? 200 : 201).json({ message: req.params.testId ? "Тест обновлён" : "Тест создан", test: saved });
  } catch (error) {
    await transaction.rollback();
    res.status(500).json({ message: "Не удалось сохранить тест", error: error.message });
  }
};

const deleteTest = async (req, res) => {
  try {
    const access = await findManageableCourse(req.params.courseId, req.user);
    if (access.error) return res.status(access.status).json({ message: access.error });
    const test = await Test.findOne({ where: { id: req.params.testId, courseId: access.course.id, isDeleted: false } });
    if (!test) return res.status(404).json({ message: "Тест не найден" });

    const reason = String(req.body?.reason || "").trim().slice(0, 2000);
    if (!reason) return res.status(400).json({ message: "Укажите причину удаления теста" });

    if (req.user.role !== "admin") {
      if (test.deletionRequestStatus === "pending") {
        return res.status(409).json({ message: "Запрос на удаление этого теста уже отправлен администратору" });
      }
      await test.update({ deletionRequestStatus: "pending", deletionReason: reason });
      return res.json({ message: "Запрос на удаление теста отправлен администратору. Тест пока доступен студентам.", test, deleted: false });
    }

    const enrollments = await Enrollment.findAll({
      where: { courseId: access.course.id, status: ["active", "completed"] },
      attributes: ["userId"],
    });
    await test.update({ isDeleted: true, isPublished: false, deletionRequestStatus: "approved", deletionReason: reason });
    const notifications = enrollments.map(({ userId }) => ({
      userId,
      type: "course",
      title: "Тест удалён",
      message: `Тест «${test.title}» из курса «${access.course.title}» больше недоступен. Причина: ${reason}`,
      link: "/my-courses",
    }));
    if (access.course.createdById && access.course.createdById !== req.user.id) notifications.push({
      userId: access.course.createdById,
      type: "moderation",
      title: "Тест удалён администратором",
      message: `Администратор удалил тест «${test.title}». Причина: ${reason}`,
      link: `/teacher/courses/${access.course.id}/tests`,
    });
    if (notifications.length) await Notification.bulkCreate(notifications);
    res.json({ message: "Тест удалён. История попыток сохранена.", deleted: true });
  } catch (error) {
    res.status(500).json({ message: "Не удалось удалить тест", error: error.message });
  }
};

module.exports = { listTests, createTest: saveTest, updateTest: saveTest, deleteTest };
