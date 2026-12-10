const { Course, Lesson, Test, User, Question, AnswerOption, Notification, Enrollment } = require("../models");

const pendingContent = async (_req, res) => {
  try {
    const [courses, deletions, lessons, tests] = await Promise.all([
      Course.findAll({
        where: { reviewStatus: "pending", deletionRequestStatus: null, isDeleted: false },
        include: [{ model: User, as: "creator", attributes: ["id", "email", "nickname"] }],
        order: [["updatedAt", "DESC"]],
      }),
      Course.findAll({
        where: { deletionRequestStatus: "pending", isDeleted: false },
        include: [{ model: User, as: "creator", attributes: ["id", "email", "nickname"] }],
        order: [["updatedAt", "DESC"]],
      }),
      Lesson.findAll({
        where: { reviewStatus: "pending", isDeleted: false },
        include: [{
          model: Course,
          as: "course",
          attributes: ["id", "title", "createdById"],
          include: [{ model: User, as: "creator", attributes: ["id", "email", "nickname"] }],
        }],
        order: [["updatedAt", "DESC"]],
      }),
      Test.findAll({
        where: { reviewStatus: "pending", isDeleted: false },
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
    res.json({ courses, lessons, tests, deletions, total: courses.length + lessons.length + tests.length + deletions.length });
  } catch (error) {
    res.status(500).json({ message: "Не удалось загрузить очередь модерации", error: error.message });
  }
};

const reviewContent = async (req, res) => {
  try {
    const { type, id } = req.params;
    const { decision, comment = "" } = req.body || {};
    const models = { courses: Course, lessons: Lesson, tests: Test, deletions: Course };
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
    if (type !== "deletions" && (item.reviewStatus !== "pending" || item.isDeleted)) {
      return res.status(409).json({ message: "Материал уже рассмотрен или не ожидает проверки" });
    }
    if (type === "deletions") {
      if (item.deletionRequestStatus !== "pending" || item.isDeleted) {
        return res.status(409).json({ message: "Запрос на удаление уже рассмотрен" });
      }
      if (decision === "approve") {
        const enrollments = await Enrollment.findAll({
          where: { courseId: item.id, status: ["active", "completed"] },
          attributes: ["userId"],
        });
        await item.update({ isDeleted: true, isPublished: false, deletionRequestStatus: "approved" });
        const reason = item.deletionReason || "Курс снят с платформы по решению администрации.";
        const notifications = enrollments.map(({ userId }) => ({
          userId,
          type: "course",
          title: "Курс удалён",
          message: `[course:${item.id}:deleted] Курс «${item.title}» удалён с платформы. Причина: ${reason}`,
          link: "/my-courses",
        }));
        if (item.createdById) notifications.push({
          userId: item.createdById,
          type: "moderation",
          title: "Удаление курса одобрено",
          message: `Администратор одобрил удаление курса «${item.title}». Причина: ${reason}`,
          link: "/teacher",
        });
        await Notification.bulkCreate(notifications);
      } else {
        await item.update({ deletionRequestStatus: "rejected" });
        await Notification.create({
          userId: item.createdById,
          type: "moderation",
          title: "В удалении курса отказано",
          message: `Администратор отклонил запрос на удаление курса «${item.title}». Причина: ${String(comment).trim().slice(0, 2000)}`,
          link: "/teacher",
        });
      }
      return res.json({ message: decision === "approve" ? "Курс удалён с платформы" : "Запрос на удаление отклонён", item });
    }

    await item.update({
      reviewStatus: decision === "approve" ? "approved" : "rejected",
      isPublished: decision === "approve",
      moderationComment: decision === "reject" ? String(comment).trim().slice(0, 2000) : null,
    });

    let courseId = null;
    let teacherId = null;
    if (type === "courses") {
      courseId = item.id;
      teacherId = item.createdById;
    } else {
      courseId = item.courseId;
      const course = await Course.findByPk(courseId, { attributes: ["id", "createdById"] });
      teacherId = course?.createdById;
    }

    if (teacherId && decision === "reject") {
      const typeName = type === "courses" ? "Курс" : type === "lessons" ? "Урок" : "Тест";
      const editLink = type === "courses" ? `/teacher/courses/${courseId}/edit` : type === "tests" ? `/teacher/courses/${courseId}/tests` : `/courses/${courseId}`;
      await Notification.create({
        userId: teacherId,
        type: "moderation",
        title: `${typeName} отклонён модератором`,
        message: `Материал «${item.title}» не прошёл проверку. Причина: ${String(comment).trim().slice(0, 2000)}. Исправьте материал и отправьте его повторно на модерацию.`,
        link: editLink,
      });
    } else if (teacherId && decision === "approve") {
      const typeName = type === "courses" ? "Курс" : type === "lessons" ? "Урок" : "Тест";
      await Notification.create({
        userId: teacherId,
        type: "moderation",
        title: `${typeName} опубликован`,
        message: `Материал «${item.title}» успешно прошёл модерацию и опубликован.`,
        link: type === "courses" ? `/course/${courseId}` : type === "tests" ? `/teacher/courses/${courseId}/tests` : `/courses/${courseId}`,
      });
    }
    res.json({
      message: decision === "approve" ? "Материал одобрен и опубликован" : "Материал отклонён",
      item,
    });
  } catch (error) {
    res.status(500).json({ message: "Не удалось сохранить решение модерации", error: error.message });
  }
};

module.exports = { pendingContent, reviewContent };
