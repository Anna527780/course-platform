const { Course, Lesson, Test, User, Question, AnswerOption, Notification, Enrollment, Certificate } = require("../models");

const pendingContent = async (_req, res) => {
  try {
    const [courses, deletions, lessons, tests, lessonDeletions, testDeletions] = await Promise.all([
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
        include: [{ model: Course, as: "course", attributes: ["id", "title", "createdById"], include: [{ model: User, as: "creator", attributes: ["id", "email", "nickname"] }] }],
        order: [["updatedAt", "DESC"]],
      }),
      Test.findAll({
        where: { reviewStatus: "pending", isDeleted: false },
        include: [
          { model: Course, as: "course", attributes: ["id", "title", "createdById"], include: [{ model: User, as: "creator", attributes: ["id", "email", "nickname"] }] },
          { model: Question, as: "questions", include: [{ model: AnswerOption, as: "options" }] },
        ],
        order: [["updatedAt", "DESC"]],
      }),
      Lesson.findAll({
        where: { deletionRequestStatus: "pending", isDeleted: false },
        include: [{ model: Course, as: "course", attributes: ["id", "title", "createdById"], include: [{ model: User, as: "creator", attributes: ["id", "email", "nickname"] }] }],
        order: [["updatedAt", "DESC"]],
      }),
      Test.findAll({
        where: { deletionRequestStatus: "pending", isDeleted: false },
        include: [
          { model: Course, as: "course", attributes: ["id", "title", "createdById"], include: [{ model: User, as: "creator", attributes: ["id", "email", "nickname"] }] },
          { model: Question, as: "questions", include: [{ model: AnswerOption, as: "options" }] },
        ],
        order: [["updatedAt", "DESC"]],
      }),
    ]);
    res.json({
      courses, lessons, tests, deletions, lessonDeletions, testDeletions,
      total: courses.length + lessons.length + tests.length + deletions.length + lessonDeletions.length + testDeletions.length,
    });
  } catch (error) {
    res.status(500).json({ message: "Не удалось загрузить очередь модерации", error: error.message });
  }
};

const reviewContent = async (req, res) => {
  try {
    const { type, id } = req.params;
    const { decision, comment = "" } = req.body || {};
    const direct = req.body?.direct === true;
    const models = {
      courses: Course, lessons: Lesson, tests: Test, deletions: Course,
      "lesson-deletions": Lesson, "test-deletions": Test,
    };
    const Model = models[type];
    if (!Model) return res.status(400).json({ message: "Неизвестный тип материала" });
    if (!["approve", "reject"].includes(decision)) return res.status(400).json({ message: "Выберите решение: одобрить или отклонить" });
    if (decision === "reject" && !String(comment).trim()) return res.status(400).json({ message: "Укажите причину отклонения" });

    const item = await Model.findByPk(id);
    if (!item) return res.status(404).json({ message: "Материал не найден" });
    const isDeletion = ["deletions", "lesson-deletions", "test-deletions"].includes(type);
    if (isDeletion) {
      if ((!direct && item.deletionRequestStatus !== "pending") || item.isDeleted) return res.status(409).json({ message: "Запрос на удаление уже рассмотрен" });

      const isCourseDeletion = type === "deletions";
      const courseId = isCourseDeletion ? item.id : item.courseId;
      const course = isCourseDeletion ? item : await Course.findByPk(courseId);
      const teacherId = isCourseDeletion ? item.createdById : course?.createdById;
      const materialTitle = item.title;
      const typeName = isCourseDeletion ? "Курс" : type === "lesson-deletions" ? "Урок" : "Тест";

      if (decision === "approve") {
        if (direct && (typeof comment !== "string" || !comment.trim())) return res.status(400).json({ message: "Укажите причину удаления" });
        if (direct) item.deletionReason = comment.trim().slice(0, 2000);
        const enrollments = await Enrollment.findAll({
          where: { courseId, status: ["active", "completed"] },
          attributes: ["userId"],
        });
        let linkedTests = [];
        if (type === "lesson-deletions") {
          linkedTests = await Test.findAll({ where: { lessonId: item.id, courseId, isDeleted: false } });
          if (linkedTests.length) {
            await Test.update(
              { isDeleted: true, isPublished: false, deletionRequestStatus: "approved", deletionReason: item.deletionReason || "Удалено вместе с уроком." },
              { where: { id: linkedTests.map((test) => test.id) } },
            );
          }
        }
        await item.update({ isDeleted: true, isPublished: false, deletionRequestStatus: "approved", deletionReason: item.deletionReason });
        const reason = item.deletionReason || "Материал снят с платформы по решению администрации.";
        const notifications = enrollments.map(({ userId }) => ({
          userId, type: "course", title: `${typeName} удалён`,
          message: `${isCourseDeletion ? `[course:${courseId}:deleted] ` : ""}${typeName} «${materialTitle}» из курса «${course?.title || materialTitle}» больше недоступен. Причина: ${reason}${linkedTests.length ? " Вместе с уроком удалён привязанный тест." : ""}`,
          link: "/my-courses",
        }));
        if (teacherId) notifications.push({
          userId: teacherId, type: "moderation", title: direct ? `${typeName} удалён администратором` : `Удаление ${typeName.toLowerCase()} одобрено`,
          message: `${direct ? "Администратор удалил материал" : "Администратор одобрил удаление материала"} «${materialTitle}». Причина: ${reason}`,
          link: isCourseDeletion ? "/teacher" : type === "test-deletions" ? `/teacher/courses/${courseId}/tests` : `/courses/${courseId}`,
        });
        if (notifications.length) await Notification.bulkCreate(notifications);
      } else {
        await item.update({ deletionRequestStatus: "rejected" });
        if (teacherId) await Notification.create({
          userId: teacherId, type: "moderation", title: `В удалении ${typeName.toLowerCase()} отказано`,
          message: `Администратор отклонил запрос на удаление «${materialTitle}». Причина: ${String(comment).trim().slice(0, 2000)}. При необходимости исправьте материал и отправьте запрос повторно.`,
          link: isCourseDeletion ? "/teacher" : type === "test-deletions" ? `/teacher/courses/${courseId}/tests` : `/courses/${courseId}`,
        });
      }
      return res.json({ message: decision === "approve" ? `${typeName} удалён с платформы` : "Запрос на удаление отклонён", item });
    }

    if (item.reviewStatus !== "pending" || item.isDeleted) return res.status(409).json({ message: "Материал уже рассмотрен или не ожидает проверки" });
    await item.update({
      reviewStatus: decision === "approve" ? "approved" : "rejected",
      isPublished: decision === "approve",
      moderationComment: decision === "reject" ? String(comment).trim().slice(0, 2000) : null,
    });

    const courseId = type === "courses" ? item.id : item.courseId;
    const course = type === "courses" ? item : await Course.findByPk(courseId, { attributes: ["id", "createdById"] });
    const teacherId = type === "courses" ? item.createdById : course?.createdById;
    const typeName = type === "courses" ? "Курс" : type === "lessons" ? "Урок" : "Тест";
    const editLink = type === "courses" ? `/teacher/courses/${courseId}/edit` : type === "tests" ? `/teacher/courses/${courseId}/tests` : `/courses/${courseId}`;

    if (teacherId) {
      if (decision === "reject") await Notification.create({
        userId: teacherId, type: "moderation", title: `${typeName} отклонён модератором`,
        message: `Материал «${item.title}» не прошёл проверку. Причина: ${String(comment).trim().slice(0, 2000)}. Исправьте материал и отправьте его повторно на модерацию.`,
        link: editLink,
      });
      else await Notification.create({
        userId: teacherId, type: "moderation", title: `${typeName} опубликован`,
        message: `Материал «${item.title}» успешно прошёл модерацию и опубликован.`,
        link: type === "courses" ? `/course/${courseId}` : editLink,
      });
    }
    res.json({ message: decision === "approve" ? "Материал одобрен и опубликован" : "Материал отклонён", item });
  } catch (error) {
    res.status(500).json({ message: "Не удалось сохранить решение модерации", error: error.message });
  }
};


const listUsers = async (req, res) => {
  try {
    const users = await User.findAll({
      attributes: ["id", "email", "role", "nickname", "avatar", "bio", "certificateNameRu", "certificateNameEn", "createdAt"],
      include: [
        { model: Enrollment, as: "enrollments", include: [{ model: Course, as: "course", attributes: ["id", "title"], where: { isDeleted: false }, required: false }] },
      ],
      order: [["createdAt", "DESC"]],
    });
    const certificates = await Certificate.findAll({ attributes: ["id", "userId", "courseId", "certificateNumber"] });
    const courses = await Course.findAll({ where: { isDeleted: false }, attributes: ["id","title","createdById","isPublished","reviewStatus"] });
    res.json({ users: users.map(user => ({ ...user.toJSON(), createdCourses: courses.filter(c => c.createdById === user.id), certificates: certificates.filter(item => item.userId === user.id) })) });
  } catch (error) {
    res.status(500).json({ message: "Не удалось загрузить пользователей", error: error.message });
  }
};

const updateCertificateNames = async (req, res) => {
  try {
    const user = await User.findByPk(req.params.id);
    if (!user) return res.status(404).json({ message: "Пользователь не найден" });
    const certificateNameRu = String(req.body.certificateNameRu || "").trim();
    const certificateNameEn = String(req.body.certificateNameEn || "").trim();
    if (certificateNameRu.length > 160 || certificateNameEn.length > 160) return res.status(400).json({ message: "Имя не должно превышать 160 символов" });
    await user.update({ certificateNameRu, certificateNameEn });
    res.json({ message: "Данные для сертификата обновлены", user: { id: user.id, certificateNameRu, certificateNameEn } });
  } catch (error) {
    res.status(500).json({ message: "Не удалось обновить данные сертификата" });
  }
};


const sendUserNotification = async (req, res) => {
  try {
    const user = await User.findByPk(req.params.id);
    if (!user) return res.status(404).json({ message: "Пользователь не найден" });
    const title = String(req.body.title || "").trim().slice(0, 200);
    const message = String(req.body.message || "").trim().slice(0, 4000);
    if (!title || !message) return res.status(400).json({ message: "Заполните заголовок и текст уведомления" });
    const notification = await Notification.create({ userId: user.id, type: "admin", title, message, link: "/profile/notifications" });
    res.status(201).json({ message: "Уведомление отправлено", notification });
  } catch (error) {
    res.status(500).json({ message: "Не удалось отправить уведомление" });
  }
};

module.exports = { pendingContent, reviewContent, listUsers, updateCertificateNames, sendUserNotification };
