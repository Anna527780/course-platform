const { Course, Lesson, Test, Enrollment, User, LessonProgress, TestAttempt } = require("../models");

const getDashboard = async (req, res) => {
  try {
    const where = req.user.role === "admin" ? { isDeleted: false } : { createdById: req.user.id, isDeleted: false };
    const courses = await Course.findAll({
      where,
      attributes: ["id", "title", "description", "category", "isPublished", "reviewStatus", "moderationComment", "deletionRequestStatus", "createdAt"],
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
            { model: User, as: "student", attributes: ["id", "email", "nickname"] },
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
        const averageScore = attempts.length
          ? Math.round(attempts.reduce((sum, attempt) => sum + Number(attempt.percentage || 0), 0) / attempts.length)
          : null;
        return {
          enrollmentId: enrollment.id,
          studentId: enrollment.student?.id,
          name: enrollment.student?.nickname || enrollment.student?.email || "Студент",
          email: enrollment.student?.email || "",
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
      return {
        id: data.id,
        title: data.title,
        description: data.description,
        category: data.category,
        isPublished: data.isPublished,
        reviewStatus: data.reviewStatus,
        moderationComment: data.moderationComment,
        deletionRequestStatus: data.deletionRequestStatus,
        lessonsCount: activeLessons.length,
        publishedLessonsCount: lessons.filter((lesson) => lesson.isPublished).length,
        testsCount: tests.length,
        publishedTestsCount: tests.filter((test) => test.isPublished).length,
        studentsCount: students.length,
        completedStudentsCount: students.filter((student) => student.status === "completed").length,
        students,
      };
    });

    const allStudents = courseRows.flatMap((course) =>
      course.students.map((student) => ({ ...student, courseId: course.id, courseTitle: course.title }))
    );
    const uniqueStudents = new Set(allStudents.map((student) => student.studentId)).size;
    const totalEnrollments = allStudents.length;
    const averageProgress = totalEnrollments
      ? Math.round(allStudents.reduce((sum, student) => sum + student.progress, 0) / totalEnrollments)
      : 0;

    res.json({
      stats: {
        courses: courseRows.length,
        lessons: courseRows.reduce((sum, course) => sum + course.lessonsCount, 0),
        tests: courseRows.reduce((sum, course) => sum + course.testsCount, 0),
        students: uniqueStudents,
        enrollments: totalEnrollments,
        averageProgress,
      },
      courses: courseRows,
      students: allStudents.sort((a, b) => new Date(b.lastActivity) - new Date(a.lastActivity)),
    });
  } catch (error) {
    console.error("Teacher dashboard error:", error);
    res.status(500).json({ message: "Не удалось загрузить кабинет преподавателя", error: error.message });
  }
};

module.exports = { getDashboard };
