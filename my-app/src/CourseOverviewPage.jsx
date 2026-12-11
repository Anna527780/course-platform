import Avatar from "./Avatar";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "./api";
import Chat from "./Chat";
import "./CourseOverviewPage.css";
import Breadcrumbs from "./Breadcrumbs";

const API_ORIGIN = (import.meta.env.VITE_API_URL || "http://localhost:3000/api").replace(/\/api\/?$/, "");
const mediaUrl = (value) => value?.startsWith("/uploads/") ? `${API_ORIGIN}${value}` : value;

export default function CourseOverviewPage({ userRole }) {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [chatOpen, setChatOpen] = useState(false);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get(`/student/courses/${courseId}`);
      setData(response.data);
    } catch (err) {
      setError(err.response?.data?.message || "Не удалось загрузить информацию о курсе");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [courseId]);

  const enroll = async () => {
    if (userRole === "teacher") return;
    if (!localStorage.getItem("token")) {
      navigate("/login", { state: { from: `/course/${courseId}` } });
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (Number(course.price) > 0) {
        navigate(`/payment/${courseId}`);
      } else {
        await api.post(`/student/courses/${courseId}/enroll`);
        navigate(`/learn/${courseId}`);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Не удалось записаться на курс");
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <main className="course-overview-page"><div className="course-overview-state">Загружаем информацию о курсе…</div></main>;
  if (error && !data) return <main className="course-overview-page"><div className="course-overview-state"><h2>Не удалось открыть курс</h2><p>{error}</p><div className="course-error-actions"><button type="button" onClick={load}>Повторить</button><Link to="/">Вернуться к курсам</Link></div></div></main>;
  if (!data) return null;

  const { course, lessons = [], enrollment, isInstructor } = data;
  const canOpenChat = Boolean(isInstructor || (userRole !== "teacher" && enrollment));

  return (
    <main className="course-overview-page">
      <div className="course-overview-container">
        <Breadcrumbs items={[{ label: "Каталог курсов", to: "/" }, { label: course.title }]} />
        <section className="course-overview-hero">
          {course.imageUrl ? <img src={mediaUrl(course.imageUrl)} alt="" /> : <div className="course-overview-placeholder" />}
          <div className="course-overview-hero-content">
            <span className="course-overview-eyebrow">ОНЛАЙН-КУРС</span>
            <h1>{course.title}</h1>
            <div className="course-overview-tags">
              {course.category && <span>{course.category}</span>}
              {course.level && <span>{course.level}</span>}
            </div>
            <p>{course.description || "Описание курса пока не добавлено."}</p>
            {data.teacher && <div className="course-teacher-person"><Avatar src={data.teacher.avatar}/><span>Преподаватель: <strong>{data.teacher.nickname?.trim() || data.teacher.email || "Преподаватель курса"}</strong></span></div>}
            <div className="course-overview-facts">
              <span>{course.duration || "Продолжительность не указана"}</span>
              <strong>{!course.price || Number(course.price) === 0 ? "Бесплатно" : `${course.price} руб.`}</strong>
            </div>
          </div>
        </section>

        {error && <div className="course-overview-alert">{error}</div>}

        <section className="course-overview-section">
          <div className="course-overview-section-heading">
            <div><h2>Программа курса</h2><p>Познакомьтесь с темами, которые входят в обучение.</p></div>
            <span>{lessons.length} {lessons.length === 1 ? "урок" : lessons.length < 5 ? "урока" : "уроков"}</span>
          </div>
          {lessons.length ? (
            <ol className="course-overview-lessons">
              {lessons.map((lesson, index) => (
                <li key={lesson.id}>
                  <span className="course-overview-lesson-number">{String(index + 1).padStart(2, "0")}</span>
                  <span>{lesson.title}</span>
                  {canOpenChat && <small>Доступен участникам</small>}
                </li>
              ))}
            </ol>
          ) : <div className="course-overview-empty">Преподаватель пока не опубликовал уроки.</div>}
        </section>

        <section className="course-overview-enroll">
          {isInstructor ? (
            <>
              <div><h2>Вы преподаватель этого курса</h2><p>Управляйте учебными материалами и общайтесь со студентами.</p></div>
              <div className="course-overview-actions">
                <button onClick={() => navigate(`/courses/${course.id}`)}>Управлять уроками</button>
                <button className="course-overview-chat-button" onClick={() => setChatOpen((value) => !value)}>{chatOpen ? "Скрыть чат" : "Открыть чат курса"}</button>
              </div>
            </>
          ) : userRole === "teacher" ? (
            <>
              <div><h2>Информация о курсе</h2><p>Запись и оплата курсов доступны только студентам.</p></div>
              <button className="course-overview-unavailable" disabled>{Number(course.price) > 0 ? "Перейти к оплате" : "Записаться и начать обучение"}</button>
            </>
          ) : enrollment ? (
            <>
              <div><h2>Вы записаны на курс</h2><p>Все уроки и тесты доступны в разделе обучения.</p></div>
              <div className="course-overview-actions">
                <button onClick={() => navigate(`/learn/${course.id}`)}>Продолжить обучение</button>
                <button className="course-overview-chat-button" onClick={() => setChatOpen((value) => !value)}>{chatOpen ? "Скрыть чат" : "Открыть чат курса"}</button>
              </div>
            </>
          ) : (
            <>
              <div><h2>Готовы начать обучение?</h2><p>Запишитесь на курс, чтобы получить доступ к урокам, тестам и чату участников.</p></div>
              <button disabled={busy} onClick={enroll}>{busy ? "Подготавливаем…" : Number(course.price) > 0 ? "Перейти к оплате" : "Записаться и начать обучение"}</button>
            </>
          )}
        </section>
      </div>
      {canOpenChat && chatOpen && <Chat key={course.id} courseId={course.id} courseTitle={course.title} userEmail="" onClose={() => setChatOpen(false)} />}
    </main>
  );
}
