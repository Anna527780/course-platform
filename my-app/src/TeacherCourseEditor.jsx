import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api, { updateCourse } from "./api";
import "./TeacherCourseEditor.css";
import Breadcrumbs from "./Breadcrumbs";

const categories = ["Программирование", "Аналитика", "Дизайн", "Игры", "Маркетинг", "Управление", "Детям"];

export default function TeacherCourseEditor() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const [course, setCourse] = useState(null);
  const [form, setForm] = useState({ title: "", description: "", category: "", level: "Начальный", price: "0", duration: "", contentStatus: "in_progress" });
  const [image, setImage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api.get(`/courses/${courseId}`).then(({ data }) => {
      if (!active) return;
      setCourse(data);
      setForm({ title: data.title || "", description: data.description || "", category: data.category || "", level: data.level || "Начальный", price: String(data.price ?? 0), duration: data.duration || "", contentStatus: data.contentStatus || "in_progress" });
    }).catch((err) => {
      if (active) setError(err.response?.data?.message || "Не удалось загрузить курс");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [courseId]);

  const change = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event) => {
    event.preventDefault();
    if (image && !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(image.type)) {
      setError("Выберите изображение JPG, PNG, WEBP или GIF.");
      return;
    }
    if (image && image.size > 5 * 1024 * 1024) {
      setError("Размер обложки не должен превышать 5 МБ.");
      return;
    }
    setSaving(true);
    setError("");
    const body = new FormData();
    Object.entries(form).forEach(([key, value]) => body.append(key, key === "price" ? String(Number(value) || 0) : value));
    if (image) body.append("image", image);
    try {
      await updateCourse(courseId, body);
      navigate("/teacher");
    } catch (err) {
      setError(err.response?.data?.message || "Не удалось сохранить изменения");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <main className="teacher-course-editor"><div className="teacher-course-editor-card">Загружаем данные курса…</div></main>;
  if (!course) return <main className="teacher-course-editor"><div className="teacher-course-editor-card"><h2>Не удалось открыть курс</h2><p>{error}</p><Link to="/teacher">Вернуться в кабинет</Link></div></main>;

  return <main className="teacher-course-editor">
    <div className="teacher-course-editor-container">
      <Breadcrumbs items={[{ label: "Кабинет преподавателя", to: "/teacher" }, { label: course.title, to: `/course/${courseId}` }, { label: "Редактирование курса" }]} />
      <section className="teacher-course-editor-card">
        <span className="teacher-course-editor-eyebrow">УПРАВЛЕНИЕ КУРСОМ</span>
        <h1>Редактирование курса</h1>
        <p className="teacher-course-editor-intro">Изменения будут отображаться на странице курса и в каталоге.</p>
        <form onSubmit={submit}>
          <label>Название курса<input required minLength={3} maxLength={150} value={form.title} onChange={(e) => change("title", e.target.value)} /></label>
          <label>Категория<select required value={form.category} onChange={(e) => change("category", e.target.value)}><option value="">Выберите категорию</option>{categories.map((item) => <option key={item}>{item}</option>)}</select></label>
          <label>Уровень<select value={form.level} onChange={(e) => change("level", e.target.value)}><option>Начальный</option><option>Средний</option><option>Продвинутый</option></select></label>
          <label>Готовность курса<select value={form.contentStatus} onChange={e=>change("contentStatus", e.target.value)}><option value="in_progress">Курс в разработке</option><option value="complete">Курс завершён</option></select></label>
          <label>Цена (руб.)<input type="number" min="0" value={form.price} onChange={(e) => change("price", e.target.value)} /></label>
          <label>Продолжительность<input value={form.duration} onChange={(e) => change("duration", e.target.value)} placeholder="Например, 12 часов" /></label>
          <label>Описание<textarea rows="5" value={form.description} onChange={(e) => change("description", e.target.value)} /></label>
          <label>Обложка курса<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => { setImage(e.target.files?.[0] || null); setError(""); }} /></label>
          {course.imageUrl && !image && <small>Текущая обложка сохранится, если не выбрать новую.</small>}
          {error && <div className="teacher-course-editor-error">{error}</div>}
          <div className="teacher-course-editor-actions"><button type="button" className="teacher-course-editor-cancel" onClick={() => navigate("/teacher")}>Отмена</button><button type="submit" disabled={saving}>{saving ? "Сохраняем…" : "Сохранить изменения"}</button></div>
        </form>
      </section>
    </div>
  </main>;
}
