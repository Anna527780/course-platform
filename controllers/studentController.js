"use strict";

const {
  User, Course, Lesson, Test, Question, AnswerOption, Enrollment,
  LessonProgress, TestAttempt, AttemptAnswer, DemoPurchase, Notification,
} = require("../models");
const { Op } = require("sequelize");
const { Certificate } = require("../models");

const getEnrollment = (userId, courseId) =>
  Enrollment.findOne({ where: { userId, courseId, status: ["active", "completed"] } });

const getProgressSummary = async (enrollment) => {
  const [lessons, materialRecords, tests, passedAttempts] = await Promise.all([
    Lesson.findAll({ where: { courseId: enrollment.courseId, isPublished: true, isDeleted: false }, attributes: ["id"] }),
    LessonProgress.findAll({ where: { enrollmentId: enrollment.id }, attributes: ["lessonId"] }),
    Test.findAll({ where: { courseId: enrollment.courseId, isPublished: true, isDeleted: false }, attributes: ["id", "lessonId"] }),
    TestAttempt.findAll({ where: { enrollmentId: enrollment.id, passed: true }, attributes: ["testId"] }),
  ]);
  const materialIds = new Set(materialRecords.map((item) => item.lessonId));
  const passedTestIds = new Set(passedAttempts.map((item) => item.testId));
  const lessonTests = new Map();
  for (const test of tests) {
    if (test.lessonId) {
      if (!lessonTests.has(test.lessonId)) lessonTests.set(test.lessonId, []);
      lessonTests.get(test.lessonId).push(test.id);
    }
  }
  const completedLessonIds = new Set(lessons
    .filter((lesson) => materialIds.has(Number(lesson.id)) &&
      (lessonTests.get(lesson.id) || []).every((testId) => passedTestIds.has(testId)))
    .map((lesson) => lesson.id));
  const finalTests = tests.filter((test) => !test.lessonId);
  const completedFinalTests = finalTests.filter((test) => passedTestIds.has(test.id)).length;
  const totalUnits = lessons.length + finalTests.length;
  const completedUnits = completedLessonIds.size + completedFinalTests;
  return {
    progress: totalUnits ? Math.round((completedUnits / totalUnits) * 100) : 0,
    completedLessons: completedLessonIds,
    materialCompletedLessons: materialIds,
    passedTestIds,
    completedFinalTests,
    totalLessons: lessons.length,
    totalFinalTests: finalTests.length,
    isCourseCompleted: totalUnits > 0 && completedUnits === totalUnits,
  };
};

const syncEnrollmentCompletion = async (enrollment, summary) => {
  if (summary.isCourseCompleted && enrollment.status !== "completed") {
    const completedAt = new Date();
    await enrollment.update({ status: "completed", completedAt });
    const existingCertificate = await Certificate.findOne({ where: { userId: enrollment.userId, courseId: enrollment.courseId } });
    if (!existingCertificate) {
      const { User } = require("../models");
      const [student, course] = await Promise.all([
        User.findByPk(enrollment.userId, { attributes: ["email", "nickname"] }),
        Course.findByPk(enrollment.courseId, { attributes: ["id", "title", "createdById"] }),
      ]);
      if (course?.createdById) await Notification.create({
        userId: course.createdById, type: "certificate", title: "Студент завершил курс",
        message: "Студент " + (student?.nickname || student?.email || ("ID " + enrollment.userId)) + " завершил курс «" + (course.title || "Курс") + "». Проверьте результаты и отправьте запрос администратору на выдачу сертификата.",
        link: "/teacher/courses/" + course.id + "/students",
      });
    }
  } else if (!summary.isCourseCompleted && enrollment.status === "completed") {
    await enrollment.update({ status: "active", completedAt: null });
  }
};

const getMyCourses = async (req, res) => {
  try {
    // Notify learners about courses that had already been removed before deletion notifications were introduced.
    const removedEnrollments = await Enrollment.findAll({
      where: { userId: req.user.id, status: ["active", "completed"] },
      include: [{
        model: Course,
        as: "course",
        where: { isDeleted: true },
        required: true,
        attributes: ["id", "title", "deletionReason"],
      }],
    });
    for (const enrollment of removedEnrollments) {
      const course = enrollment.course;
      const marker = `[course:${course.id}:deleted]`;
      const existingNotice = await Notification.findOne({
        where: { userId: req.user.id, type: "course", message: { [Op.like]: `%${marker}%` } },
        attributes: ["id"],
      });
      if (!existingNotice) {
        await Notification.create({
          userId: req.user.id,
          type: "course",
          title: "Курс удалён",
          message: `${marker} Курс «${course.title}» больше недоступен. ${course.deletionReason ? "Причина: " + course.deletionReason : "Причина удаления не была сохранена."}`,
          link: "/my-courses",
        });
      }
    }

    const enrollments = await Enrollment.findAll({
      where: { userId: req.user.id, status: ["active", "completed"], isHidden: req.query.includeHidden === "true" },
      include: [{
        model: Course,
        as: "course",
        attributes: ["id", "title", "description", "category", "level", "price", "duration", "imageUrl"],
        where: { isDeleted: false },
        required: true,
      }],
      order: [["enrolledAt", "DESC"]],
    });

    const result = await Promise.all(enrollments.filter((item) => item.course).map(async (enrollment) => {
      const summary = await getProgressSummary(enrollment);
      await syncEnrollmentCompletion(enrollment, summary);
      const [purchase, testAttempts, certificate] = await Promise.all([
        DemoPurchase.findOne({
          where: { userId: req.user.id, courseId: enrollment.courseId },
          attributes: ["id"],
        }),
        TestAttempt.findAll({
          where: { enrollmentId: enrollment.id, passed: true, completedAt: { [Op.ne]: null } },
          attributes: ["testId", "percentage"],
        }),
        Certificate.findOne({
          where: { userId: req.user.id, courseId: enrollment.courseId },
          attributes: ["id", "certificateNumber", "issuedAt"],
        }),
      ]);
      const bestScores = new Map();
      for (const attempt of testAttempts) {
        bestScores.set(attempt.testId, Math.max(bestScores.get(attempt.testId) || 0, Number(attempt.percentage || 0)));
      }
      const scores = [...bestScores.values()];
      const averageTestScore = scores.length
        ? Math.round(scores.reduce((sum, value) => sum + value, 0) / scores.length)
        : null;
      return {
        enrollmentId: enrollment.id,
        isPurchased: Boolean(purchase),
        status: enrollment.status,
        enrolledAt: enrollment.enrolledAt,
        completedAt: enrollment.completedAt,
        progress: summary.progress,
        completedLessons: summary.completedLessons.size,
        totalLessons: summary.totalLessons,
        averageTestScore,
        testsCompleted: scores.length,
        certificateIssued: Boolean(certificate),
        certificateNumber: certificate?.certificateNumber || null,
        certificateIssuedAt: certificate?.issuedAt || null,
        course: enrollment.course,
      };
    }));

    res.json({ courses: result });
  } catch (error) {
    console.error("My courses error:", error);
    res.status(500).json({ message: "Не удалось загрузить мои курсы", error: error.message });
  }
};

const getPurchaseHistory = async (req, res) => {
  try {
    const purchases = await DemoPurchase.findAll({
      where: { userId: req.user.id },
      include: [{ model: Course, as: "course", attributes: ["id", "title", "category", "imageUrl"] }],
      order: [["paidAt", "DESC"]],
    });
    res.json({ purchases });
  } catch (error) {
    console.error("Purchase history error:", error);
    res.status(500).json({ message: "Не удалось загрузить историю покупок", error: error.message });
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

    const purchase = await DemoPurchase.findOne({ where: { userId: req.user.id, courseId: enrollment.courseId } });
    const course = await Course.findByPk(enrollment.courseId, { attributes: ["price"] });
    if (purchase || Number(course?.price || 0) > 0) {
      return res.status(403).json({ code: "PAID_COURSE_CANNOT_BE_LEFT", message: "Приобретённый курс нельзя покинуть. Вы можете скрыть его из списка, сохранив доступ и прогресс." });
    }

    await enrollment.update({ status: "cancelled", completedAt: null, isHidden: false });
    res.json({ message: "Вы покинули курс" });
  } catch (error) {
    console.error("Leave course error:", error);
    res.status(500).json({ message: "Не удалось покинуть курс", error: error.message });
  }
};

const hidePaidCourse = async (req, res) => {
  try {
    const enrollment = await Enrollment.findOne({
      where: { userId: req.user.id, courseId: req.params.courseId, status: ["active", "completed"] },
    });
    if (!enrollment) return res.status(404).json({ message: "Запись на курс не найдена" });
    const purchase = await DemoPurchase.findOne({ where: { userId: req.user.id, courseId: enrollment.courseId } });
    const course = await Course.findByPk(enrollment.courseId, { attributes: ["price"] });
    if (!purchase && Number(course?.price || 0) <= 0) {
      return res.status(400).json({ message: "Скрывать можно только приобретённые платные курсы." });
    }
    await enrollment.update({ isHidden: true });
    res.json({ message: "Курс скрыт. Доступ и прогресс сохранены." });
  } catch (error) {
    console.error("Hide course error:", error);
    res.status(500).json({ message: "Не удалось скрыть курс", error: error.message });
  }
};

const unhidePaidCourse = async (req, res) => {
  try {
    const enrollment = await Enrollment.findOne({
      where: { userId: req.user.id, courseId: req.params.courseId, status: ["active", "completed"] },
    });
    if (!enrollment) return res.status(404).json({ message: "Запись на курс не найдена" });
    await enrollment.update({ isHidden: false });
    res.json({ message: "Курс возвращён в список" });
  } catch (error) {
    console.error("Unhide course error:", error);
    res.status(500).json({ message: "Не удалось вернуть курс", error: error.message });
  }
};

const getStudentCourse = async (req, res) => {
  try {
    const course = await Course.findByPk(req.params.courseId, {
      attributes: ["id", "title", "description", "category", "level", "price", "duration", "imageUrl", "createdById", "isPublished", "isDeleted"],
    });
    if (!course || course.isDeleted) return res.status(404).json({ message: "Курс удалён или больше недоступен" });

    const isInstructor = Boolean(req.user && (Number(course.createdById) === Number(req.user.id) || req.user.role === "admin"));
    if (!course.isPublished && !isInstructor) return res.status(404).json({ message: "Курс ещё не опубликован" });
    const enrollment = req.user?.role === "user" ? await getEnrollment(req.user.id, course.id) : null;
    const canAccessMaterials = Boolean(enrollment || isInstructor);
    const lessons = await Lesson.findAll({
      where: { courseId: course.id, ...(req.user?.role === "admin" ? {} : { isPublished: true }), isDeleted: false },
      attributes: canAccessMaterials
        ? ["id", "title", "textContent", "imageUrl", "inlineImages", "videoUrl", "position"]
        : ["id", "title", "imageUrl", "position"],
      order: [["position", "ASC"], ["id", "ASC"]],
    });

    const lessonProgress = enrollment
      ? await LessonProgress.findAll({ where: { enrollmentId: enrollment.id }, attributes: ["lessonId", "completedAt"] })
      : [];
    const summary = enrollment ? await getProgressSummary(enrollment) : null;
    if (enrollment) await syncEnrollmentCompletion(enrollment, summary);
    const materialIds = new Set(lessonProgress.map((item) => Number(item.lessonId)));

    const tests = (enrollment || req.user?.role === "admin")
      ? await Test.findAll({
          where: { courseId: course.id, ...(req.user?.role === "admin" ? {} : { isPublished: true }), isDeleted: false },
          attributes: ["id", "lessonId", "title", "description", "passingScore", "maxAttempts"],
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
          attributes: ["id", "testId", "score", "maxScore", "percentage", "passed", "startedAt", "completedAt"],
          include: [{model: AttemptAnswer, as: "answers", attributes: ["questionId", "selectedOptionIds", "isCorrect", "awardedPoints"]}],
          order: [["createdAt", "DESC"]],
        })
      : [];
    const questionStats = {};
    const completedTestIds = [...new Set(attempts.filter(a => a.completedAt).map(a => a.testId))].filter(id => tests.some(t => t.id === id));
    if (enrollment && completedTestIds.length) {
      const peers = await Enrollment.findAll({where:{courseId:course.id,status:["active","completed"]},attributes:["id","userId"]});
      const peerUsers = new Map(peers.map(e => [e.id,e.userId]));
      const rows = await TestAttempt.findAll({where:{enrollmentId:peers.map(e=>e.id),testId:completedTestIds,completedAt:{[Op.ne]:null}},include:[{model:AttemptAnswer,as:"answers",attributes:["questionId","isCorrect"]}],order:[["completedAt","DESC"],["id","DESC"]]});
      for(const test of tests.filter(t=>completedTestIds.includes(t.id))){
        const latest = [...new Map(rows.filter(a=>a.testId===test.id).reverse().map(a=>[peerUsers.get(a.enrollmentId),a])).values()];
        questionStats[test.id] = test.questions.map(q=>{
          const answers=latest.flatMap(a=>a.answers.filter(x=>x.questionId===q.id));
          return {id:q.id,text:q.text,percentage:answers.length?Math.round(100*answers.filter(a=>a.isCorrect).length/answers.length):null};
        });
      }
    }
    const [certificate] = enrollment ? await Promise.all([
      Certificate.findOne({ where: { userId: req.user.id, courseId: course.id }, attributes: ["id", "certificateNumber", "issuedAt"] }),
    ]) : [null];
    const bestPassedScores = new Map();
    for (const attempt of attempts.filter(item => item.passed && item.completedAt)) {
      bestPassedScores.set(attempt.testId, Math.max(bestPassedScores.get(attempt.testId) || 0, Number(attempt.percentage || 0)));
    }
    const passedScores = [...bestPassedScores.values()];
    const averageTestScore = passedScores.length
      ? Math.round(passedScores.reduce((sum, value) => sum + value, 0) / passedScores.length)
      : null;

    const teacher = await User.findByPk(course.createdById, { attributes: ['id', 'nickname', 'avatar', 'email'] });
    res.json({
      course,
      teacher,
      enrollment,
      isInstructor,
      canAccessMaterials,
      lessons: lessons.map((lesson) => ({
        ...lesson.toJSON(),
        materialCompleted: materialIds.has(lesson.id),
        completed: summary ? summary.completedLessons.has(lesson.id) : false,
        requiredTests: tests.filter((test) => test.lessonId === lesson.id).map((test) => ({
          id: test.id,
          title: test.title,
          passed: summary?.passedTestIds.has(test.id) || false,
        })),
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
      questionStats,
      completedAt: enrollment?.completedAt || null,
      averageTestScore,
      testsCompleted: passedScores.length,
      certificateIssued: Boolean(certificate),
      certificateNumber: certificate?.certificateNumber || null,
      progress: summary?.progress || 0,
    });
  } catch (error) {
    console.error("Student course error:", error);
    res.status(500).json({ message: "Не удалось загрузить курс", error: error.message });
  }
};

const enrollInCourse = async (req, res) => {
  try {
    const course = await Course.findByPk(req.params.courseId);
    if (!course || course.isDeleted || !course.isPublished) return res.status(404).json({ message: "Курс не найден или больше недоступен" });
    const existingEnrollment = await getEnrollment(req.user.id, course.id);
    if (existingEnrollment) {
      if (existingEnrollment.isHidden) await existingEnrollment.update({ isHidden: false });
      return res.status(200).json({ message: "Вы уже записаны на курс", enrollment: existingEnrollment });
    }
    const paidCourse = Number(course.price) > 0;
    const existingPurchase = paidCourse ? await DemoPurchase.findOne({ where: { userId: req.user.id, courseId: course.id } }) : null;
    if (paidCourse && !existingPurchase && req.body?.demoPaymentConfirmed !== true) {
      return res.status(402).json({ code: "PAYMENT_REQUIRED", message: "Курс платный. Для записи перейдите на страницу демонстрационной оплаты." });
    }
    const [enrollment] = await Enrollment.findOrCreate({
      where: { userId: req.user.id, courseId: course.id },
      defaults: { userId: req.user.id, courseId: course.id, status: "active" },
    });
    if (enrollment.status !== "active") await enrollment.update({ status: "active", completedAt: null });
    if (paidCourse && !existingPurchase) {
      const methodLabels = { card: "Банковская карта", erip: "ЕРИП", wallet: "Электронный кошелёк" };
      await DemoPurchase.create({
        userId: req.user.id, courseId: course.id,
        orderNumber: "CP-" + Date.now() + "-" + Math.floor(Math.random() * 100000),
        amount: Number(course.price), currency: "RUB",
        paymentMethod: methodLabels[req.body?.paymentMethod] || methodLabels.card,
        status: "paid", paidAt: new Date(),
      });
    }
    res.status(200).json({ message: "Вы записаны на курс", enrollment });
  } catch (error) {
    console.error("Enrollment error:", error);
    res.status(500).json({ message: "Не удалось записаться на курс", error: error.message });
  }
};

const completeLesson = async (req, res) => {
  try {
    const enrollment = await getEnrollment(req.user.id, Number(req.params.courseId));
    if (!enrollment) return res.status(403).json({ message: "Сначала запишитесь на курс" });
    const course = await Course.findByPk(req.params.courseId, { attributes: ["isPublished", "isDeleted"] });
    if (!course?.isPublished || course.isDeleted) return res.status(404).json({ message: "Курс ещё не опубликован" });
    const lesson = await Lesson.findOne({
      where: { id: req.params.lessonId, courseId: req.params.courseId, isPublished: true, isDeleted: false },
    });
    if (!lesson) return res.status(404).json({ message: "Опубликованный урок не найден" });

    const [record, created] = await LessonProgress.findOrCreate({
      where: { enrollmentId: enrollment.id, lessonId: lesson.id },
      defaults: { enrollmentId: enrollment.id, lessonId: lesson.id },
    });

    const summary = await getProgressSummary(enrollment);
    await syncEnrollmentCompletion(enrollment, summary);

    res.json({
      message: created ? "Материал урока отмечен как изученный" : "Материал урока уже был отмечен как изученный",
      materialCompleted: true,
      completed: summary.completedLessons.has(lesson.id),
      completedAt: record.completedAt,
      progress: summary.progress,
    });
  } catch (error) {
    res.status(500).json({ message: "Не удалось сохранить прогресс урока", error: error.message });
  }
};

const submitTest = async (req, res) => {
  const transaction = await Test.sequelize.transaction();
  try {
    const test = await Test.findOne({
      where: { id: req.params.testId, isPublished: true, isDeleted: false },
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

    const course = await Course.findByPk(test.courseId, { attributes: ["isPublished", "isDeleted"] });
    if (!course?.isPublished || course.isDeleted) {
      await transaction.rollback();
      return res.status(404).json({ message: "Курс ещё не опубликован" });
    }

    const enrollment = await getEnrollment(req.user.id, test.courseId);
    if (!enrollment) {
      await transaction.rollback();
      return res.status(403).json({ message: "Сначала запишитесь на курс" });
    }

    if (test.lessonId && !await LessonProgress.findOne({where:{enrollmentId:enrollment.id,lessonId:test.lessonId},transaction})) {
      await transaction.rollback();
      return res.status(403).json({message:"Сначала отметьте материал урока изученным"});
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

    const summary = await getProgressSummary(enrollment);
    await syncEnrollmentCompletion(enrollment, summary);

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
        courseProgress: summary.progress,
        answers: gradedAnswers.map(({ questionId, isCorrect, awardedPoints }) => ({ questionId, isCorrect, awardedPoints })),
      },
    });
  } catch (error) {
    await transaction.rollback();
    console.error("Submit test error:", error);
    res.status(500).json({ message: "Не удалось проверить тест", error: error.message });
  }
};

module.exports = { getMyCourses, getPurchaseHistory, leaveCourse, hidePaidCourse, unhidePaidCourse, getStudentCourse, enrollInCourse, completeLesson, submitTest };
