import Avatar, { mediaSource } from "./Avatar";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api, { deleteCourse } from "./api";
import "./TeacherDashboard.css";

const Stat = ({ label, value, hint }) => (
  <div className="teacher-stat">
    <span className="teacher-stat-value">{value}</span>
    <span className="teacher-stat-label">{label}</span>
    {hint && <small>{hint}</small>}
  </div>
);

export default function TeacherDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");

  const loadDashboard = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/teacher/dashboard");
      setData(response.data);
    } catch (err) {
      setError(err.response?.data?.message || "Не удалось загрузить данные кабинета");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
    const refresh = () => { if (document.visibilityState === "visible") loadDashboard(); };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => { window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", refresh); };
  }, []);

  const handleDeleteCourse = async (course) => {
    const reason = window.prompt(`Укажите причину удаления курса «${course.title}». Для преподавателя запрос будет отправлен администратору; при удалении администратором курс будет снят с платформы сразу. Причину увидят затронутые пользователи:`);
    if (reason === null) return;
    if (!reason.trim()) { setActionError("Для отправки запроса необходимо указать причину удаления."); return; }
    setActionError("");
    try { await deleteCourse(course.id, reason.trim()); setActionError(""); await loadDashboard(); }
    catch (err) { setActionError(err.response?.data?.message || "Не удалось удалить курс"); }
  };

  if (loading) return <main className="teacher-page"><div className="teacher-state">Загружаем кабинет преподавателя…</div></main>;
  if (error) return <main className="teacher-page"><div className="teacher-state teacher-error"><h2>Не удалось открыть кабинет</h2><p>{error}</p><button onClick={loadDashboard}>Повторить</button></div></main>;

  const stats = data?.stats || {};
  return (
    <main className="teacher-page">
      <div className="teacher-container">
        <div className="teacher-heading">
          <div><span className="teacher-eyebrow">РАБОЧЕЕ ПРОСТРАНСТВО</span><h1>Кабинет преподавателя</h1><p>Управляйте учебными материалами и следите за результатами студентов.</p></div>
          <Link className="teacher-primary" to="/">Открыть каталог курсов</Link>
        </div>

        <section className="teacher-stats">
          <Stat label="Мои курсы" value={stats.courses || 0} />
          <Stat label="Уроки" value={stats.lessons || 0} />
          <Stat label="Тесты" value={stats.tests || 0} />
          <Stat label="Студенты" value={stats.students || 0} hint={`${stats.enrollments || 0} записей на курсы`} />
          <Stat label="Средний прогресс" value={`${stats.averageProgress || 0}%`} />
          <Stat label="Средний результат тестов" value={stats.averageTestScore === null || stats.averageTestScore === undefined ? "—" : `${stats.averageTestScore}%`} hint="Среднее по студентам" />
        </section>

        {data.mostUncompletedLessons?.length > 0 && (
          <section className="teacher-section teacher-analytics-section">
            <div className="teacher-section-heading">
              <div><h2>Уроки, которые чаще остаются непройденными</h2><p>Показаны опубликованные уроки с наибольшей долей студентов, которые ещё не завершили материал или связанные с ним тесты.</p></div>
            </div>
            <div className="teacher-table-wrap">
              <table className="teacher-table teacher-analytics-table">
                <thead><tr><th>Курс</th><th>Урок</th><th>Не завершили</th><th>Доля студентов</th></tr></thead>
                <tbody>{data.mostUncompletedLessons.map((lesson) => (
                  <tr key={`${lesson.courseId}-${lesson.lessonId}`}>
                    <td>{lesson.courseTitle}{lesson.courseDeleted && <small style={{marginLeft:8,color:"#777"}}>Удалён</small>}</td><td>{lesson.title}</td>
                    <td>{lesson.studentsNotCompleted} из {lesson.studentsCount}</td>
                    <td><div className="teacher-analytics-value"><strong>{lesson.notCompletedPercent}%</strong><span className="teacher-analytics-track"><i style={{width:`${lesson.notCompletedPercent}%`}} /></span></div></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </section>
        )}

        {actionError && <div className="teacher-alert">{actionError}</div>}
        <section className="teacher-section">
          <div className="teacher-section-heading"><div><h2>Мои курсы</h2><p>Содержание и активность по каждому курсу</p></div><Link className="teacher-secondary" to="/">+ Создать курс</Link></div>
          {data.courses.length === 0 ? <div className="teacher-empty"><h3>Пока нет созданных курсов</h3><p>Создайте курс в каталоге, чтобы начать добавлять уроки и тесты.</p><Link to="/">Перейти к курсам</Link></div> :
            <div className="teacher-course-list">{data.courses.map(course => (
              <article className="teacher-course-card" key={course.id}>
                <div className="teacher-course-intro">{course.imageUrl && <img className="teacher-course-cover" src={mediaSource(course.imageUrl)} alt="" />}<div className="teacher-course-main"><div className="teacher-course-title-row"><h3>{course.title}</h3><span className={`teacher-status ${course.isDeleted ? "" : course.reviewStatus === "approved" ? "published" : course.reviewStatus === "pending" ? "pending" : course.reviewStatus === "rejected" ? "rejected" : ""}`}>{course.isDeleted ? "Удалён" : course.reviewStatus === "pending" ? "На модерации" : course.reviewStatus === "rejected" ? "Отклонён" : course.isPublished ? "Опубликован" : "Черновик"}</span></div><p>{course.category || "Без категории"}</p>{course.moderationComment && <p className="teacher-moderation-comment">Комментарий модератора: {course.moderationComment}</p>}
                  {course.deletionRequestStatus === "pending" && <p className="teacher-moderation-comment">Запрос на удаление отправлен администратору. Курс пока не удалён.</p>}
                  {course.deletionRequestStatus === "rejected" && <p className="teacher-moderation-comment">Администратор отклонил предыдущий запрос на удаление. При необходимости можно отправить его повторно.</p>}
                  <div className="teacher-course-metrics"><span>{course.lessonsCount} уроков</span><span>{course.testsCount} тестов</span><span>{course.studentsCount} студентов</span><span>{course.completedStudentsCount} завершили</span><span>{course.averageTestScore === null ? "Нет результатов тестов" : `Средний результат: ${course.averageTestScore}%`}</span></div>
                </div>
                </div>
                {!course.isDeleted && <div className="teacher-course-actions">
                  <Link to={`/courses/${course.id}`}>Уроки</Link>
                  <Link to={`/teacher/courses/${course.id}/tests`}>Тесты</Link>
                  <Link to={`/teacher/courses/${course.id}/students`}>Студенты курса</Link>
                  <Link to={`/teacher/courses/${course.id}/edit`}>Изменить курс</Link>
                  <button type="button" disabled={course.deletionRequestStatus === "pending"} onClick={() => handleDeleteCourse(course)}>{course.deletionRequestStatus === "pending" ? "Запрос отправлен" : course.deletionRequestStatus === "rejected" ? "Повторить запрос" : "Удалить курс"}</button>
                </div>}
                {course.students.length > 0 && <div className="teacher-progress-list"><h4>Прогресс студентов</h4>{course.students.slice(0, 5).map(student => <div className="teacher-progress-row" key={student.enrollmentId}><div className="teacher-person"><Avatar src={student.avatar}/><div className="teacher-student"><strong>{student.name}</strong>{student.email !== student.name && <small>{student.email}</small>}</div></div><div className="teacher-progress-track"><span style={{ width: `${student.progress}%` }} /></div><b>{student.progress}%</b><small>{student.averageScore === null ? "Нет попыток" : `Тесты: ${student.averageScore}%`}</small></div>)}</div>}
              </article>
            ))}</div>
          }
        </section>

        <section className="teacher-section">
          <div className="teacher-section-heading"><div><h2>Последняя активность студентов</h2><p>Недавнее обучение по вашим курсам</p></div></div>
          {data.students.length === 0 ? <div className="teacher-empty compact">Пока никто не записался на ваши курсы.</div> :
            <div className="teacher-table-wrap"><table className="teacher-table"><thead><tr><th>Студент</th><th>Курс</th><th>Прогресс</th><th>Пройдено тестов</th><th>Последняя активность</th></tr></thead><tbody>{data.students.slice(0, 12).map((student, index) => <tr key={`${student.enrollmentId}-${index}`}><td><div className="teacher-person"><Avatar src={student.avatar}/><div><strong>{student.name}</strong>{student.email !== student.name && <small>{student.email}</small>}</div></div></td><td>{student.courseTitle}{student.courseDeleted && <small style={{marginLeft:8,color:"#777"}}>Удалён</small>}</td><td>{student.progress}%</td><td>{student.passedTests} / {student.attemptsCount}</td><td>{student.lastActivity ? new Date(student.lastActivity).toLocaleDateString("ru-RU") : "—"}</td></tr>)}</tbody></table></div>
          }
        </section>
      </div>
    </main>
  );
}
