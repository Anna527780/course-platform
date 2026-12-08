const { Course, Lesson, Test, Enrollment, User, LessonProgress, TestAttempt } = require("../models");

const getDashboard = async (req, res) => {
  try {
    const where = req.user.role === "admin" ? {} : { createdById: req.user.id };
    const courses = await Course.findAll({
      where,
      attributes: ["id", "title", "description", "category", "isPublished", "createdAt"],
      include: [
        { model: Lesson, as: "courseLessons", attributes: ["id", "title", "isPublished"] },
        { model: Test, as: "courseTests", attributes: ["id", "title", "isPublished"] },
        {
          model: Enrollment,
          as: "enrollments",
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
      const lessons = data.courseLessons || [];
      const tests = data.courseTests || [];
      const enrollments = data.enrollments || [];
      const students = enrollments.map((enrollment) => {
        const completedLessons = enrollment.lessonProgress?.length || 0;
        const progress = lessons.length ? Math.round((completedLessons / lessons.length) * 100) : 0;
        const attempts = (enrollment.testAttempts || []).filter((attempt) => attempt.completedAt);
        const averageScore = attempts.length
          ? Math.round(attempts.reduce((sum, attempt) => sum + Number(attempt.percentage || 0), 0) / attempts.length)
          : null;
        return {
          enrollmentId: enrollment.id,
          studentId: enrollment.student?.id,
          name: enrollment.student?.nickname || enrollment.student?.email || "Студент",
          email: enrollment.student?.email || "",
          status: enrollment.status,
          enrolledAt: enrollment.enrolledAt,
          progress,
          completedLessons,
          totalLessons: lessons.length,
          attemptsCount: attempts.length,
          averageScore,
          passedTests: attempts.filter((attempt) => attempt.passed).length,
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
        lessonsCount: lessons.length,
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
