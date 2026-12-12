const { Question, AnswerOption, AttemptAnswer, Course, Lesson, Test, Enrollment, User, LessonProgress, TestAttempt, Notification, Certificate, SupportMessage } = require("../models");

const getDashboard = async (req, res) => {
  try {
    const where = req.user.role === "admin" ? { isDeleted: false } : { createdById: req.user.id };
    const courses = await Course.findAll({
      where,
      attributes: ["id", "title", "description", "category", "imageUrl", "isDeleted", "isPublished", "reviewStatus", "moderationComment", "deletionRequestStatus", "createdAt"],
      include: [
        { model: Lesson, as: "courseLessons", where: { isDeleted: false }, required: false, attributes: ["id", "title", "isPublished", "isDeleted", "reviewStatus", "moderationComment"] },
        { model: Test, as: "courseTests", where: { isDeleted: false }, required: false, attributes: ["id", "title", "lessonId", "isPublished", "isDeleted", "reviewStatus", "moderationComment"] },
        {
          model: Enrollment,
          as: "enrollments",
          where: { status: ["active", "completed"] },
          required: false,
          attributes: ["id", "status", "enrolledAt", "completedAt"],
          include: [
            { model: User, as: "student", attributes: ["id", "email", "nickname", "avatar"] },
            { model: LessonProgress, as: "lessonProgress", attributes: ["id", "lessonId", "completedAt"] },
            { model: TestAttempt, as: "testAttempts", attributes: ["id", "testId", "percentage", "passed", "completedAt"] },
          ],
        },
      ],
      order: [["createdAt", "DESC"]],
    });

    const courseRows = courses.map((course) => {
      const data = course.toJSON();
      const activeLessons = (data.courseLessons || []).filter((lesson) => !lesson.isDeleted);
      const lessons = activeLessons.filter((lesson) => lesson.isPublished);
      const tests = (data.courseTests || []).filter((test) => !test.isDeleted);
      const publishedTests = tests.filter((test) => test.isPublished);
      const lessonTests = publishedTests.filter((test) => test.lessonId);
      const finalTests = publishedTests.filter((test) => !test.lessonId);
      const enrollments = data.enrollments || [];
      const students = enrollments.map((enrollment) => {
        const materialIds = new Set((enrollment.lessonProgress || []).map((item) => item.lessonId));
        const activeTestIds = new Set(tests.map((test) => test.id));
        const attempts = (enrollment.testAttempts || []).filter((attempt) => attempt.completedAt && activeTestIds.has(attempt.testId));
        const passedTestIds = new Set(attempts.filter((attempt) => attempt.passed).map((attempt) => attempt.testId));
        const completedLessons = lessons.filter((lesson) =>
          materialIds.has(lesson.id) && lessonTests.filter((test) => test.lessonId === lesson.id).every((test) => passedTestIds.has(test.id))
        ).length;
        const completedFinalTests = finalTests.filter((test) => passedTestIds.has(test.id)).length;
        const totalUnits = lessons.length + finalTests.length;
        const progress = totalUnits ? Math.round(((completedLessons + completedFinalTests) / totalUnits) * 100) : 0;
        // Match the student course page: average the best passed score for each test.
        const bestScoresByTest = new Map();
        for (const attempt of attempts.filter((item) => item.passed)) {
          bestScoresByTest.set(attempt.testId, Math.max(bestScoresByTest.get(attempt.testId) || 0, Number(attempt.percentage || 0)));
        }
        const bestScores = [...bestScoresByTest.values()];
        const averageScore = bestScores.length
          ? Math.round(bestScores.reduce((sum, score) => sum + score, 0) / bestScores.length)
          : null;
        return {
          enrollmentId: enrollment.id,
          studentId: enrollment.student?.id,
          name: enrollment.student?.nickname || enrollment.student?.email || "Студент",
          email: enrollment.student?.email || "", avatar: enrollment.student?.avatar || "",
          status: totalUnits > 0 && progress === 100 ? "completed" : "active",
          enrolledAt: enrollment.enrolledAt,
          progress,
          completedLessons,
          totalLessons: lessons.length,
          attemptsCount: attempts.length,
          averageScore,
          passedTests: passedTestIds.size,
          lastActivity: [...(enrollment.lessonProgress || []).map((item) => item.completedAt), ...attempts.map((item) => item.completedAt)]
            .filter(Boolean).sort((a, b) => new Date(b) - new Date(a))[0] || enrollment.enrolledAt,
        };
      });
      const courseAverageScores = students.filter((student) => student.averageScore !== null).map((student) => student.averageScore);
      const averageTestScore = courseAverageScores.length
        ? Math.round(courseAverageScores.reduce((sum, score) => sum + score, 0) / courseAverageScores.length)
        : null;
      const lessonCompletion = lessons.map((lesson) => {
        const requiredTests = lessonTests.filter((test) => test.lessonId === lesson.id);
        const notCompleted = enrollments.filter((enrollment) => {
          const materialCompleted = (enrollment.lessonProgress || []).some((item) => item.lessonId === lesson.id);
          const attempts = (enrollment.testAttempts || []).filter((attempt) =>
            attempt.completedAt && attempt.passed && requiredTests.some((test) => test.id === attempt.testId)
          );
          const passedTestIds = new Set(attempts.map((attempt) => attempt.testId));
          return !materialCompleted || !requiredTests.every((test) => passedTestIds.has(test.id));
        }).length;
        return {
          lessonId: lesson.id,
          title: lesson.title,
          studentsNotCompleted: notCompleted,
          studentsCount: enrollments.length,
          notCompletedPercent: enrollments.length ? Math.round((notCompleted / enrollments.length) * 100) : 0,
        };
      }).filter((lesson) => lesson.studentsCount > 0)
        .sort((a, b) => b.notCompletedPercent - a.notCompletedPercent || b.studentsNotCompleted - a.studentsNotCompleted)
        .slice(0, 5);
      return {
        id: data.id,
        title: data.title,
        description: data.description,
        category: data.category,
        imageUrl: data.imageUrl,
        isPublished: data.isPublished,
        isDeleted: data.isDeleted,
        reviewStatus: data.reviewStatus,
        moderationComment: data.moderationComment,
        deletionRequestStatus: data.deletionRequestStatus,
        lessonsCount: activeLessons.length,
        publishedLessonsCount: lessons.filter((lesson) => lesson.isPublished).length,
        testsCount: tests.length,
        publishedTestsCount: tests.filter((test) => test.isPublished).length,
        studentsCount: students.length,
        completedStudentsCount: students.filter((student) => student.status === "completed").length,
        averageTestScore,
        mostUncompletedLessons: lessonCompletion,
        students,
      };
    });

    const allStudents = courseRows.flatMap((course) =>
      course.students.map((student) => ({ ...student, courseId: course.id, courseTitle: course.title, courseDeleted: course.isDeleted }))
    );
    const uniqueStudents = new Set(allStudents.map((student) => student.studentId)).size;
    const totalEnrollments = allStudents.length;
    const averageProgress = totalEnrollments
      ? Math.round(allStudents.reduce((sum, student) => sum + student.progress, 0) / totalEnrollments)
      : 0;
    const studentTestAverages = allStudents.filter((student) => student.averageScore !== null).map((student) => student.averageScore);
    const averageTestScore = studentTestAverages.length
      ? Math.round(studentTestAverages.reduce((sum, score) => sum + score, 0) / studentTestAverages.length)
      : null;
    const mostUncompletedLessons = courseRows.flatMap((course) =>
      course.mostUncompletedLessons.map((lesson) => ({
        ...lesson,
        courseId: course.id,
        courseTitle: course.title,
      }))
    ).sort((a, b) => b.notCompletedPercent - a.notCompletedPercent || b.studentsNotCompleted - a.studentsNotCompleted).slice(0, 5);

    res.json({
      stats: {
        courses: courseRows.length,
        lessons: courseRows.reduce((sum, course) => sum + course.lessonsCount, 0),
        tests: courseRows.reduce((sum, course) => sum + course.testsCount, 0),
        students: uniqueStudents,
        enrollments: totalEnrollments,
        averageProgress,
        averageTestScore,
      },
      mostUncompletedLessons,
      courses: courseRows,
      students: allStudents.sort((a, b) => new Date(b.lastActivity) - new Date(a.lastActivity)),
    });
  } catch (error) {
    console.error("Teacher dashboard error:", error);
    res.status(500).json({ message: "Не удалось загрузить кабинет преподавателя", error: error.message });
  }
};


const getCourseStudents = async (req, res) => {
  try {
    const course = await Course.findOne({ where: { id: req.params.courseId, isDeleted: false } });
    if (!course) return res.status(404).json({ message: "Курс не найден" });
    if (req.user.role !== "admin" && Number(course.createdById) !== Number(req.user.id)) return res.status(403).json({ message: "Можно просматривать студентов только собственного курса" });
    const [lessons, tests, enrollments, certificates] = await Promise.all([
      Lesson.findAll({ where: { courseId: course.id, isPublished: true, isDeleted: false }, attributes: ["id"] }),
      Test.findAll({ where: { courseId: course.id, isPublished: true, isDeleted: false }, attributes: ["id", "lessonId", "title"] }),
      Enrollment.findAll({ where: { courseId: course.id, status: ["active", "completed"] }, include: [
        { model: User, as: "student", attributes: ["id", "email", "nickname", "avatar"] },
        { model: LessonProgress, as: "lessonProgress", attributes: ["lessonId", "completedAt"] },
        { model: TestAttempt, as: "testAttempts", attributes: ["id", "testId", "percentage", "passed", "completedAt"] },
      ], order: [["enrolledAt", "DESC"]] }),
      Certificate.findAll({ where: { courseId: course.id }, attributes: ["id", "userId", "certificateNumber", "issuedAt"] }),
    ]);
    const lessonTests = tests.filter(test => test.lessonId), finalTests = tests.filter(test => !test.lessonId);
    const unreadRows = await SupportMessage.findAll({
      attributes: ["userId", [require("sequelize").fn("COUNT", require("sequelize").col("id")), "unread"]],
      where: { courseId: course.id, senderRole: "user", isReadByTeacher: false },
      group: ["userId"], raw: true,
    });
    const unreadByStudent = new Map(unreadRows.map(row => [Number(row.userId), Number(row.unread)]));
    const students = enrollments.map(enrollment => {
      const materialIds = new Set((enrollment.lessonProgress || []).map(item => item.lessonId));
      const attempts = (enrollment.testAttempts || []).filter(item => item.completedAt && tests.some(test => test.id === item.testId));
      const passedTestIds = new Set(attempts.filter(item => item.passed).map(item => item.testId));
      const completedLessons = lessons.filter(lesson => materialIds.has(lesson.id) && lessonTests.filter(test => test.lessonId === lesson.id).every(test => passedTestIds.has(test.id))).length;
      const completedFinalTests = finalTests.filter(test => passedTestIds.has(test.id)).length;
      const totalUnits = lessons.length + finalTests.length;
      const progress = totalUnits ? Math.round(((completedLessons + completedFinalTests) / totalUnits) * 100) : 0;
      const scoresByTest = new Map();
      for (const attempt of attempts) scoresByTest.set(attempt.testId, Math.max(scoresByTest.get(attempt.testId) || 0, Number(attempt.percentage || 0)));
      const scores = [...scoresByTest.values()], certificate = certificates.find(item => item.userId === enrollment.userId);
      return {
        enrollmentId: enrollment.id, studentId: enrollment.student?.id,
        name: enrollment.student?.nickname || enrollment.student?.email || "Студент", email: enrollment.student?.email || "", avatar: enrollment.student?.avatar || "",
        enrolledAt: enrollment.enrolledAt, status: progress === 100 && totalUnits > 0 ? "completed" : "active",
        progress, completedLessons, totalLessons: lessons.length, passedTests: passedTestIds.size, totalTests: tests.length,
        attemptsCount: attempts.length, averageScore: scores.length ? Math.round(scores.reduce((sum, value) => sum + value, 0) / scores.length) : null,
        lastActivity: [...(enrollment.lessonProgress || []).map(item => item.completedAt), ...attempts.map(item => item.completedAt)].filter(Boolean).sort((a,b) => new Date(b)-new Date(a))[0] || enrollment.enrolledAt,
        certificateRequestedAt: enrollment.certificateRequestedAt, certificate: certificate || null,
        unreadMessages: unreadByStudent.get(Number(enrollment.userId)) || 0,
      };
    });
    res.json({ course: { id: course.id, title: course.title }, students });
  } catch (error) { console.error("Course students error:", error); res.status(500).json({ message: "Не удалось загрузить студентов курса" }); }
};

const sendStudentMessage = async (req, res) => {
  try {
    const course = await Course.findByPk(req.params.courseId);
    if (!course || course.isDeleted) return res.status(404).json({ message: "Курс не найден" });
    if (req.user.role !== "admin" && Number(course.createdById) !== Number(req.user.id)) return res.status(403).json({ message: "Можно писать студентам только собственного курса" });
    const enrollment = await Enrollment.findOne({ where: { courseId: course.id, userId: req.params.studentId, status: ["active", "completed"] } });
    if (!enrollment) return res.status(404).json({ message: "Студент не записан на этот курс" });
    const message = String(req.body.message || "").trim();
    if (!message || message.length > 4000) return res.status(400).json({ message: "Сообщение должно содержать от 1 до 4000 символов" });
    await Notification.create({ userId: enrollment.userId, type: "teacher", title: "Сообщение преподавателя", message, link: "/learn/" + course.id });
    res.status(201).json({ message: "Сообщение отправлено студенту" });
  } catch (error) { console.error("Teacher message error:", error); res.status(500).json({ message: "Не удалось отправить сообщение" }); }
};

const requestCertificate = async (req, res) => {
  try {
    const course = await Course.findByPk(req.params.courseId);
    if (!course || course.isDeleted) return res.status(404).json({ message: "Курс не найден" });
    if (req.user.role !== "admin" && Number(course.createdById) !== Number(req.user.id)) return res.status(403).json({ message: "Запросить сертификат можно только для собственного курса" });
    const enrollment = await Enrollment.findOne({ where: { courseId: course.id, userId: req.params.studentId, status: "completed" }, include: [{ model: User, as: "student", attributes: ["id", "email", "nickname", "avatar"] }] });
    if (!enrollment) return res.status(409).json({ message: "Студент ещё не завершил курс" });
    const existing = await Certificate.findOne({ where: { userId: enrollment.userId, courseId: course.id } });
    if (existing) return res.status(409).json({ message: "Сертификат по этому курсу уже выдан" });
    if (enrollment.certificateRequestedAt) return res.json({ message: "Запрос на выдачу сертификата уже отправлен" });
    enrollment.certificateRequestedAt = new Date();
    await enrollment.save();
    const admins = await User.findAll({ where: { role: "admin" }, attributes: ["id"] });
    if (admins.length) await Notification.bulkCreate(admins.map(admin => ({
      userId: admin.id, type: "certificate", title: "Преподаватель запросил сертификат",
      message: "Преподаватель отправил запрос на выдачу сертификата студенту " + (enrollment.student?.nickname || enrollment.student?.email || enrollment.userId) + " за курс «" + course.title + "».",
      link: "/admin/users",
    })));
    res.json({ message: "Запрос на выдачу сертификата отправлен администратору" });
  } catch (error) { console.error("Certificate request error:", error); res.status(500).json({ message: "Не удалось отправить запрос на сертификат" }); }
};


const getTestAnalytics = async (req, res) => {
  try {
    const course = await Course.findOne({ where: { id: req.params.courseId, isDeleted: false } });
    if (!course) return res.status(404).json({ message: "Курс не найден" });
    if (req.user.role !== "admin" && Number(course.createdById) !== Number(req.user.id))
      return res.status(403).json({ message: "Нет доступа к курсу" });
    const enrollments = await Enrollment.findAll({ where: { courseId: course.id, status: ["active", "completed"], ...(req.params.studentId ? { userId: req.params.studentId } : {}) }, attributes: ["id", "userId"] });
    if (req.params.studentId && !enrollments.length) return res.status(404).json({ message: "Студент не записан на курс" });
    const tests = await Test.findAll({ where: { courseId: course.id, isDeleted: false }, attributes: ["id", "title"], order: [["id", "ASC"]] });
    const attempts = await TestAttempt.findAll({ where: { enrollmentId: enrollments.map(e => e.id), testId: tests.map(t => t.id), completedAt: { [require("sequelize").Op.ne]: null } }, include: [{ model: AttemptAnswer, as: "answers" }], order: [["completedAt", "DESC"], ["id", "DESC"]] });
    const questions = await Question.findAll({ where: { testId: tests.map(t => t.id) }, include: [{ model: AnswerOption, as: "options" }], order: [["position", "ASC"]] });
    const users = new Map(enrollments.map(e => [e.id, e.userId]));
    res.json({ tests: tests.map(test => {
      const rows = attempts.filter(a => a.testId === test.id);
      const qs = questions.filter(q => q.testId === test.id);
      const latest = [...new Map(rows.slice().reverse().map(a => [users.get(a.enrollmentId), a])).values()];
      if (req.params.studentId) return { id: test.id, title: test.title, attempts: rows.map(a => ({
        id: a.id, percentage: a.percentage, passed: a.passed, completedAt: a.completedAt,
        answers: a.answers.map(answer => {
          const q = qs.find(item => item.id === answer.questionId);
          const selected = (answer.selectedOptionIds || []).map(id => q?.options.find(o => Number(o.id) === Number(id))?.text || "Вариант недоступен");
          return { questionId: answer.questionId, text: q?.text || "Вопрос недоступен", isCorrect: answer.isCorrect, selected, correct: q?.options.filter(o => o.isCorrect).map(o => o.text) || [] };
        })
      })) };
      return { id: test.id, title: test.title, studentsCount: latest.length,
        average: latest.length ? Math.round(latest.reduce((sum,a) => sum + Number(a.percentage),0)/latest.length) : null,
        questions: qs.map(q => {
          const answers = latest.flatMap(a => a.answers.filter(x => x.questionId === q.id));
          const correct = answers.filter(a => a.isCorrect).length;
          return { id: q.id, text: q.text, correct, total: answers.length, percentage: answers.length ? Math.round(correct / answers.length * 100) : null };
        }) };
    }) });
  } catch (error) { console.error("Test analytics error:", error); res.status(500).json({ message: "Не удалось загрузить статистику тестов" }); }
};

module.exports = { getTestAnalytics, getDashboard, getCourseStudents, sendStudentMessage, requestCertificate };
