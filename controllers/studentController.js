"use strict";

const {
  Course, Lesson, Test, Question, AnswerOption, Enrollment,
  LessonProgress, TestAttempt, AttemptAnswer,
} = require("../models");

const getEnrollment = (userId, courseId) =>
  Enrollment.findOne({ where: { userId, courseId, status: ["active", "completed"] } });

const getMyCourses = async (req, res) => {
  try {
    const enrollments = await Enrollment.findAll({
      where: { userId: req.user.id, status: ["active", "completed"] },
      include: [{
        model: Course,
        as: "course",
        attributes: ["id", "title", "description", "category", "level", "price", "duration", "imageUrl"],
      }],
      order: [["enrolledAt", "DESC"]],
    });

    const result = await Promise.all(enrollments.filter((item) => item.course).map(async (enrollment) => {
      const totalLessons = await Lesson.count({
        where: { courseId: enrollment.courseId, isPublished: true },
      });
      const completedLessons = await LessonProgress.count({
        where: { enrollmentId: enrollment.id },
      });
      return {
        enrollmentId: enrollment.id,
        status: enrollment.status,
        enrolledAt: enrollment.enrolledAt,
        completedAt: enrollment.completedAt,
        progress: totalLessons ? Math.min(100, Math.round((completedLessons / totalLessons) * 100)) : 0,
        course: enrollment.course,
      };
    }));

    res.json({ courses: result });
  } catch (error) {
    console.error("My courses error:", error);
    res.status(500).json({ message: "Не удалось загрузить мои курсы", error: error.message });
  }
};

const leaveCourse = async (req, res) => {
  try {
    const enrollment = await Enrollment.findOne({
      where: {
        userId: req.user.id,
        courseId: req.params.courseId,
        status: ["active", "completed"],
      },
    });
    if (!enrollment) {
      return res.status(404).json({ message: "Вы не записаны на этот курс" });
    }

    await enrollment.update({ status: "cancelled", completedAt: null });
    res.json({ message: "Вы покинули курс" });
  } catch (error) {
    console.error("Leave course error:", error);
    res.status(500).json({ message: "Не удалось покинуть курс", error: error.message });
  }
};

const getStudentCourse = async (req, res) => {
  try {
    const course = await Course.findByPk(req.params.courseId, {
      attributes: ["id", "title", "description", "category", "level", "price", "duration", "imageUrl", "createdById"],
    });
    if (!course) return res.status(404).json({ message: "Курс не найден" });

    const enrollment = await getEnrollment(req.user.id, course.id);
    const isInstructor = course.createdById === req.user.id || req.user.role === "admin";
    const canAccessMaterials = Boolean(enrollment || isInstructor);
    const lessons = await Lesson.findAll({
      where: { courseId: course.id, isPublished: true },
      attributes: canAccessMaterials
        ? ["id", "title", "textContent", "imageUrl", "inlineImages", "videoUrl", "position"]
        : ["id", "title", "position"],
      order: [["position", "ASC"], ["id", "ASC"]],
    });

    const lessonProgress = enrollment
      ? await LessonProgress.findAll({ where: { enrollmentId: enrollment.id }, attributes: ["lessonId", "completedAt"] })
      : [];
    const publishedLessonIds = new Set(lessons.map((lesson) => lesson.id));
    const completedIds = new Set(lessonProgress.map((item) => item.lessonId).filter((id) => publishedLessonIds.has(id)));

    const tests = enrollment
      ? await Test.findAll({
          where: { courseId: course.id, isPublished: true },
          attributes: ["id", "title", "description", "passingScore", "maxAttempts"],
          include: [{
            model: Question, as: "questions",
            attributes: ["id", "text", "type", "points", "position"],
            include: [{ model: AnswerOption, as: "options", attributes: ["id", "text", "position"] }],
          }],
          order: [["createdAt", "ASC"]],
        })
      : [];

    const attempts = enrollment
      ? await TestAttempt.findAll({
          where: { enrollmentId: enrollment.id },
          attributes: ["id", "testId", "percentage", "passed", "startedAt", "completedAt"],
          order: [["createdAt", "DESC"]],
        })
      : [];

    res.json({
      course,
      enrollment,
      isInstructor,
      canAccessMaterials,
      lessons: lessons.map((lesson) => ({
        ...lesson.toJSON(),
        completed: completedIds.has(lesson.id),
        completedAt: lessonProgress.find((item) => item.lessonId === lesson.id)?.completedAt || null,
      })),
      tests: tests.map((test) => ({
        ...test.toJSON(),
        questions: (test.questions || []).sort((a, b) => a.position - b.position).map((question) => ({
          ...question.toJSON(),
          options: (question.options || []).sort((a, b) => a.position - b.position),
        })),
      })),
      attempts,
      progress: lessons.length ? Math.round((completedIds.size / lessons.length) * 100) : 0,
    });
  } catch (error) {
    console.error("Student course error:", error);
    res.status(500).json({ message: "Не удалось загрузить курс", error: error.message });
  }
};

const enrollInCourse = async (req, res) => {
  try {
    const course = await Course.findByPk(req.params.courseId);
    if (!course) return res.status(404).json({ message: "Курс не найден" });
    const [enrollment] = await Enrollment.findOrCreate({
      where: { userId: req.user.id, courseId: course.id },
      defaults: { userId: req.user.id, courseId: course.id, status: "active" },
    });
    if (enrollment.status !== "active") {
      await enrollment.update({ status: "active", completedAt: null });
    }
    res.status(200).json({ message: "Вы записаны на курс", enrollment });
  } catch (error) {
    res.status(500).json({ message: "Не удалось записаться на курс", error: error.message });
  }
};

const completeLesson = async (req, res) => {
  try {
    const enrollment = await getEnrollment(req.user.id, Number(req.params.courseId));
    if (!enrollment) return res.status(403).json({ message: "Сначала запишитесь на курс" });
    const lesson = await Lesson.findOne({
      where: { id: req.params.lessonId, courseId: req.params.courseId, isPublished: true },
    });
    if (!lesson) return res.status(404).json({ message: "Опубликованный урок не найден" });

    const [record, created] = await LessonProgress.findOrCreate({
      where: { enrollmentId: enrollment.id, lessonId: lesson.id },
      defaults: { enrollmentId: enrollment.id, lessonId: lesson.id },
    });

    const totalLessons = await Lesson.count({ where: { courseId: enrollment.courseId, isPublished: true } });
    const completedLessons = await LessonProgress.count({ where: { enrollmentId: enrollment.id } });
    const isCourseCompleted = totalLessons > 0 && completedLessons >= totalLessons;
    if (isCourseCompleted && enrollment.status !== "completed") {
      await enrollment.update({ status: "completed", completedAt: new Date() });
    }

    res.json({
      message: created ? "Урок отмечен как завершённый" : "Урок уже был завершён",
      completed: true,
      completedAt: record.completedAt,
      progress: totalLessons ? Math.round((completedLessons / totalLessons) * 100) : 0,
    });
  } catch (error) {
    res.status(500).json({ message: "Не удалось сохранить прогресс урока", error: error.message });
  }
};

const submitTest = async (req, res) => {
  const transaction = await Test.sequelize.transaction();
  try {
    const test = await Test.findOne({
      where: { id: req.params.testId, isPublished: true },
      include: [{
        model: Question, as: "questions",
        include: [{ model: AnswerOption, as: "options" }],
      }],
      transaction,
    });
    if (!test) {
      await transaction.rollback();
      return res.status(404).json({ message: "Опубликованный тест не найден" });
    }

    const enrollment = await getEnrollment(req.user.id, test.courseId);
    if (!enrollment) {
      await transaction.rollback();
      return res.status(403).json({ message: "Сначала запишитесь на курс" });
    }

    const previousAttempts = await TestAttempt.count({
      where: { enrollmentId: enrollment.id, testId: test.id },
      transaction,
    });
    if (test.maxAttempts && previousAttempts >= test.maxAttempts) {
      await transaction.rollback();
      return res.status(409).json({ message: "Вы использовали все попытки прохождения этого теста" });
    }

    const submitted = req.body.answers;
    if (!Array.isArray(submitted)) {
      await transaction.rollback();
      return res.status(400).json({ message: "Передайте ответы на вопросы теста" });
    }

    const answersByQuestion = new Map(submitted.map((answer) => [Number(answer.questionId), answer.selectedOptionIds]));
    let score = 0;
    const maxScore = (test.questions || []).reduce((sum, question) => sum + Number(question.points), 0);
    const gradedAnswers = [];

    for (const question of test.questions || []) {
      const selectedRaw = answersByQuestion.get(question.id);
      const selected = Array.isArray(selectedRaw) ? [...new Set(selectedRaw.map(Number))].sort((a, b) => a - b) : [];
      const correct = question.options.filter((option) => option.isCorrect).map((option) => option.id).sort((a, b) => a - b);
      const validIds = new Set(question.options.map((option) => option.id));
      if (selected.some((id) => !validIds.has(id))) {
        await transaction.rollback();
        return res.status(400).json({ message: "В ответе обнаружен вариант, не принадлежащий этому вопросу" });
      }
      const isCorrect = selected.length === correct.length && selected.every((id, index) => id === correct[index]);
      const awardedPoints = isCorrect ? Number(question.points) : 0;
      score += awardedPoints;
      gradedAnswers.push({
        questionId: question.id,
        selectedOptionIds: selected,
        isCorrect,
        awardedPoints,
      });
    }

    const percentage = maxScore ? Math.round((score / maxScore) * 10000) / 100 : 0;
    const passed = percentage >= Number(test.passingScore);
    const attempt = await TestAttempt.create({
      enrollmentId: enrollment.id,
      testId: test.id,
      score,
      maxScore,
      percentage,
      passed,
      completedAt: new Date(),
    }, { transaction });

    await AttemptAnswer.bulkCreate(gradedAnswers.map((answer) => ({ ...answer, attemptId: attempt.id })), { transaction });
    await transaction.commit();

    res.status(201).json({
      message: passed ? "Поздравляем! Тест пройден." : "Тест не пройден. Можно попробовать ещё раз, если остались попытки.",
      result: {
        attemptId: attempt.id,
        score,
        maxScore,
        percentage,
        passed,
        passingScore: Number(test.passingScore),
        attemptsUsed: previousAttempts + 1,
        attemptsRemaining: test.maxAttempts ? Math.max(0, test.maxAttempts - previousAttempts - 1) : null,
        answers: gradedAnswers.map(({ questionId, isCorrect, awardedPoints }) => ({ questionId, isCorrect, awardedPoints })),
      },
    });
  } catch (error) {
    await transaction.rollback();
    console.error("Submit test error:", error);
    res.status(500).json({ message: "Не удалось проверить тест", error: error.message });
  }
};

module.exports = { getMyCourses, leaveCourse, getStudentCourse, enrollInCourse, completeLesson, submitTest };
