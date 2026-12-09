import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "./api";
import "./MyCoursesPage.css";
import Breadcrumbs from "./Breadcrumbs";

const API_ORIGIN = (import.meta.env.VITE_API_URL || "http://localhost:3000/api").replace(/\/api\/?$/, "");
const mediaUrl = (value) => value?.startsWith("/uploads/") ? `${API_ORIGIN}${value}` : value;

export default function MyCoursesPage() {
  const navigate = useNavigate();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionId, setActionId] = useState(null);
  const [showHidden, setShowHidden] = useState(false);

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

  const handleCourseAction = async (item) => {
    const paid = (item.isPurchased || Number(item.course.price) > 0);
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
          <span className="my-courses-count">{courses.length} {courses.length === 1 ? "курс" : courses.length < 5 ? "курса" : "курсов"}</span>
        </div>

        <div className="my-courses-tabs" role="tablist" aria-label="Список курсов">
          <button type="button" className={!showHidden ? "active" : ""} onClick={() => setShowHidden(false)}>Мои курсы</button>
          <button type="button" className={showHidden ? "active" : ""} onClick={() => setShowHidden(true)}>Скрытые курсы</button>
        </div>

        {error && <div className="my-courses-error">{error}</div>}
        {loading ? <div className="my-courses-state">Загружаем ваши курсы…</div> :
          courses.length === 0 ? (
            <section className="my-courses-empty">
              <div className="my-courses-empty-icon">▤</div>
              <h2>{showHidden ? "Скрытых курсов пока нет" : "Вы пока не записаны на курсы"}</h2>
              <p>{showHidden ? "Приобретённые курсы, которые вы скрыли, будут отображаться здесь." : "Выберите интересующий курс в каталоге и начните обучение."}</p>
              {!showHidden && <Link to="/">Перейти в каталог</Link>}
            </section>
          ) : (
            <section className="my-courses-list">
              {courses.map((item) => (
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
                    <div className="my-course-actions">
                      <button onClick={() => navigate(`/learn/${item.course.id}`)}>Продолжить обучение</button>
                      <Link to={`/course/${item.course.id}`}>Страница курса</Link>
                      <button className={(item.isPurchased || Number(item.course.price) > 0) ? "my-course-hide" : "my-course-leave"} disabled={actionId === item.course.id} onClick={() => handleCourseAction(item)}>{actionId === item.course.id ? "Сохраняем…" : showHidden ? "Вернуть в мои курсы" : (item.isPurchased || Number(item.course.price) > 0) ? "Скрыть из списка" : "Покинуть курс"}</button>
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
