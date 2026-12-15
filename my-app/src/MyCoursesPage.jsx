import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "./api";
import "./MyCoursesPage.css";
import Breadcrumbs from "./Breadcrumbs";

const API_ORIGIN = (import.meta.env.VITE_API_URL || "https://course-platform-backend-k3j8.onrender.com/api").replace(/\/api\/?$/, "");
const mediaUrl = (value) => value?.startsWith("/uploads/") ? `${API_ORIGIN}${value}` : value;

export default function MyCoursesPage() {
  const navigate = useNavigate();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionId, setActionId] = useState(null);
  const [showHidden, setShowHidden] = useState(false);
  const [showCompleted, setShowCompleted] = useState(false);

  const loadCourses = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/student/my-courses", { params: { includeHidden: showHidden ? "true" : "false" } });
      setCourses(response.data.courses || []);
    } catch (err) {
      setError(err.response?.data?.message || "Не удалось загрузить ваши курсы");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadCourses(); }, [showHidden]);

  const visibleCourses = showCompleted ? courses.filter(item => item.status === "completed") : courses;

  const handleCourseAction = async (item) => {
    const paid = (item.isPurchased || Number(item.course.price) > 0);
    if (!showHidden && item.status === "completed" && !paid) return;
    const courseId = item.course.id;
    const prompt = showHidden
      ? "Вернуть курс «" + item.course.title + "» в список «Мои курсы»?"
      : paid
        ? "Скрыть курс «" + item.course.title + "» из списка? Доступ, покупка и прогресс сохранятся."
        : "Покинуть бесплатный курс «" + item.course.title + "»? Прогресс и результаты тестов сохранятся, и вы сможете записаться снова.";
    if (!window.confirm(prompt)) return;
    setActionId(courseId);
    setError("");
    try {
      if (showHidden) await api.post("/student/courses/" + courseId + "/unhide");
      else if (paid) await api.post("/student/courses/" + courseId + "/hide");
      else await api.delete("/student/courses/" + courseId + "/leave");
      await loadCourses();
    } catch (err) {
      setError(err.response?.data?.message || "Не удалось выполнить действие");
    } finally {
      setActionId(null);
    }
  };

  return (
    <main className="my-courses-page">
      <div className="my-courses-container">
        <Breadcrumbs items={[{ label: "Главная", to: "/" }, { label: "Мои курсы" }]} />
        <div className="my-courses-heading">
          <div><span className="my-courses-eyebrow">ВАШЕ ОБУЧЕНИЕ</span><h1>Мои курсы</h1><p>Курсы, на которые вы записались, и ваш прогресс обучения.</p></div>
          <span className="my-courses-count">{visibleCourses.length} {visibleCourses.length === 1 ? "курс" : visibleCourses.length < 5 ? "курса" : "курсов"}</span>
        </div>

        <div className="my-courses-tabs" role="tablist" aria-label="Список курсов">
          <button type="button" className={!showHidden && !showCompleted ? "active" : ""} onClick={() => {setShowHidden(false);setShowCompleted(false);}}>Мои курсы</button>
          <button type="button" className={!showHidden && showCompleted ? "active" : ""} onClick={() => {setShowHidden(false);setShowCompleted(true);}}>Завершённые</button>
          <button type="button" className={showHidden ? "active" : ""} onClick={() => {setShowHidden(true);setShowCompleted(false);}}>Скрытые курсы</button>
        </div>

        {error && <div className="my-courses-error">{error}</div>}
        {loading ? <div className="my-courses-state">Загружаем ваши курсы…</div> :
          visibleCourses.length === 0 ? (
            <section className="my-courses-empty">
              <div className="my-courses-empty-icon">▤</div>
              <h2>{showHidden ? "Скрытых курсов пока нет" : showCompleted ? "Завершённых курсов пока нет" : "Вы пока не записаны на курсы"}</h2>
              <p>{showHidden ? "Приобретённые курсы, которые вы скрыли, будут отображаться здесь." : showCompleted ? "Завершённые курсы и результаты обучения появятся здесь." : "Выберите интересующий курс в каталоге и начните обучение."}</p>
              {!showHidden && !showCompleted && <Link to="/">Перейти в каталог</Link>}
            </section>
          ) : (
            <section className="my-courses-list">
              {visibleCourses.map((item) => (
                <article className="my-course-card" key={item.enrollmentId}>
                  <div className="my-course-image">
                    {item.course.imageUrl ? <img src={mediaUrl(item.course.imageUrl)} alt="" /> : <div className="my-course-image-placeholder" />}
                  </div>
                  <div className="my-course-content">
                    <div className="my-course-tags">
                      {item.course.category && <span>{item.course.category}</span>}{(item.isPurchased || Number(item.course.price) > 0) && <span className="my-course-purchased">Приобретён</span>}
                      <span className={item.status === "completed" ? "my-course-completed" : ""}>{item.status === "completed" ? "Завершён" : "В процессе"}</span>
                    </div>
                    <h2>{item.course.title}</h2>
                    <p>{item.course.description || "Описание курса пока не добавлено."}</p>
                    <div className="my-course-progress-label"><span>Прогресс обучения</span><strong>{item.progress}%</strong></div>
                    <div className="my-course-progress"><span style={{ width: `${item.progress}%` }} /></div>
                    <div className="my-course-learning-meta">
                      <span>Записан: {item.enrolledAt ? new Date(item.enrolledAt).toLocaleDateString("ru-RU") : "—"}</span>
                      {item.status === "completed" && <span>Завершён: {item.completedAt ? new Date(item.completedAt).toLocaleDateString("ru-RU") : "Дата не указана"}</span>}
                      {item.testsCompleted > 0 && <span>Средний результат тестов: <strong>{item.averageTestScore}%</strong></span>}
                    </div>
                    {item.status === "completed" && <div className="my-course-certificate-status">
                      {item.certificateIssued ? <Link to="/profile/certificates">Сертификат выдан · Скачать в личном кабинете</Link> : <span>Курс завершён · Сертификат оформляется администратором</span>}
                    </div>}
                    <div className="my-course-actions">
                      <button onClick={() => navigate(`/learn/${item.course.id}`)}>{item.status === "completed" ? "Просмотреть курс" : "Продолжить обучение"}</button>
                      <Link to={`/course/${item.course.id}`}>Страница курса</Link>
                      {(showHidden || item.status !== "completed" || item.isPurchased || Number(item.course.price) > 0) && <button className={(item.isPurchased || Number(item.course.price) > 0) ? "my-course-hide" : "my-course-leave"} disabled={actionId === item.course.id} onClick={() => handleCourseAction(item)}>{actionId === item.course.id ? "Сохраняем…" : showHidden ? "Вернуть в мои курсы" : (item.isPurchased || Number(item.course.price) > 0) ? "Скрыть из списка" : "Покинуть курс"}</button>}
                    </div>
                  </div>
                </article>
              ))}
            </section>
          )
        }
      </div>
    </main>
  );
}
