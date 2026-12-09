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
  const [leavingId, setLeavingId] = useState(null);

  const loadCourses = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/student/my-courses");
      setCourses(response.data.courses || []);
    } catch (err) {
      setError(err.response?.data?.message || "Не удалось загрузить ваши курсы");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadCourses(); }, []);

  const leaveCourse = async (item) => {
    if (!window.confirm(`Покинуть курс «${item.course.title}»? Доступ к урокам и чату будет закрыт.`)) return;
    setLeavingId(item.course.id);
    setError("");
    try {
      await api.delete(`/student/courses/${item.course.id}/leave`);
      setCourses((current) => current.filter((course) => course.course.id !== item.course.id));
    } catch (err) {
      setError(err.response?.data?.message || "Не удалось покинуть курс");
    } finally {
      setLeavingId(null);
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

        {error && <div className="my-courses-error">{error}</div>}
        {loading ? <div className="my-courses-state">Загружаем ваши курсы…</div> :
          courses.length === 0 ? (
            <section className="my-courses-empty">
              <div className="my-courses-empty-icon">▤</div>
              <h2>Вы пока не записаны на курсы</h2>
              <p>Выберите интересующий курс в каталоге и начните обучение.</p>
              <Link to="/">Перейти в каталог</Link>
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
                      {item.course.category && <span>{item.course.category}</span>}{Number(item.course.price) > 0 && <span className="my-course-purchased">Приобретён</span>}
                      <span className={item.status === "completed" ? "my-course-completed" : ""}>{item.status === "completed" ? "Завершён" : "В процессе"}</span>
                    </div>
                    <h2>{item.course.title}</h2>
                    <p>{item.course.description || "Описание курса пока не добавлено."}</p>
                    <div className="my-course-progress-label"><span>Прогресс обучения</span><strong>{item.progress}%</strong></div>
                    <div className="my-course-progress"><span style={{ width: `${item.progress}%` }} /></div>
                    <div className="my-course-actions">
                      <button onClick={() => navigate(`/learn/${item.course.id}`)}>Продолжить обучение</button>
                      <Link to={`/course/${item.course.id}`}>Страница курса</Link>
                      <button className="my-course-leave" disabled={leavingId === item.course.id} onClick={() => leaveCourse(item)}>{leavingId === item.course.id ? "Выходим…" : "Покинуть курс"}</button>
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
