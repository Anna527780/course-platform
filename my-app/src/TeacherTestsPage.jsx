import QuestionStatistics from "./QuestionStatistics";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "./api";
import "./TeacherDashboard.css";
import "./TeacherTestsPage.css";
import Breadcrumbs from "./Breadcrumbs";

const blankQuestion = () => ({ text: "", type: "single", points: 1, options: [{ text: "", isCorrect: true }, { text: "", isCorrect: false }] });
const blankForm = () => ({ title: "", description: "", lessonId: "", passingScore: 60, maxAttempts: "", isPublished: false, questions: [blankQuestion()] });

export default function TeacherTestsPage() {
  const { courseId } = useParams();
  const [course, setCourse] = useState(null);
  const [tests, setTests] = useState([]);
  const [lessons, setLessons] = useState([]);
  const [form, setForm] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [statsId,setStatsId]=useState(null);
  const [stats,setStats]=useState(null);
  const [statsError,setStatsError]=useState("");
  const openStats=async(id)=>{
    if(statsId===id){setStatsId(null);return;}
    setStatsId(id);setStats(null);setStatsError("");
    try{const {data}=await api.get(`/teacher/courses/${courseId}/test-analytics`);setStats(data.tests);}
    catch(e){setStatsError(e.response?.data?.message||"Не удалось загрузить статистику");}
  };

  const load = async () => {
    setLoading(true); setError("");
    try { const [response, lessonResponse] = await Promise.all([api.get(`/teacher/courses/${courseId}/tests`), api.get(`/courses/${courseId}/lessons`)]); setCourse(response.data.course); setTests(response.data.tests); setLessons(lessonResponse.data.lessons || []); }
    catch (err) { setError(err.response?.data?.message || "Не удалось загрузить тесты"); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [courseId]);

  const patchForm = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const patchQuestion = (index, key, value) => setForm(current => ({ ...current, questions: current.questions.map((q, i) => i === index ? { ...q, [key]: value } : q) }));
  const patchOption = (qi, oi, key, value) => setForm(current => ({ ...current, questions: current.questions.map((q, i) => i !== qi ? q : ({ ...q, options: q.options.map((o, j) => j !== oi ? o : ({ ...o, [key]: value })) })) }));
  const setCorrect = (qi, oi, checked) => setForm(current => ({ ...current, questions: current.questions.map((q, i) => {
    if (i !== qi) return q;
    return { ...q, options: q.options.map((o, j) => ({ ...o, isCorrect: q.type === "single" ? j === oi && checked : j === oi ? checked : o.isCorrect })) };
  }) }));
  const startCreate = () => { setEditingId(null); setForm(blankForm()); setNotice(""); };
  const startEdit = test => { setEditingId(test.id); setForm({ title: test.title, description: test.description || "", lessonId: test.lessonId ? String(test.lessonId) : "", passingScore: test.passingScore, maxAttempts: test.maxAttempts || "", isPublished: test.isPublished, questions: test.questions.map(q => ({ text: q.text, type: q.type, points: q.points, options: q.options.map(o => ({ text: o.text, isCorrect: o.isCorrect })) })) }); setNotice(""); };
  const save = async e => {
    e.preventDefault(); setSaving(true); setError(""); setNotice("");
    try {
      const payload = { ...form, lessonId: form.lessonId ? Number(form.lessonId) : null, passingScore: Number(form.passingScore), maxAttempts: form.maxAttempts ? Number(form.maxAttempts) : null };
      if (editingId) await api.put(`/teacher/courses/${courseId}/tests/${editingId}`, payload);
      else await api.post(`/teacher/courses/${courseId}/tests`, payload);
      setForm(null); setNotice(editingId ? "Тест обновлён" : "Тест создан"); await load();
    } catch (err) { setError(err.response?.data?.message || "Не удалось сохранить тест"); }
    finally { setSaving(false); }
  };
  const remove = async test => {
    const reason = window.prompt(`Укажите причину удаления теста «${test.title}». Для преподавателя запрос отправится администратору; администратор удаляет материал сразу. Студенты получат уведомление:`);
    if (reason === null) return;
    if (!reason.trim()) { setError("Для удаления необходимо указать причину."); return; }
    try {
      const response = await api.delete(`/teacher/courses/${courseId}/tests/${test.id}`, { data: { reason: reason.trim() } });
      if (response.data?.deleted) setTests(prev => prev.filter(item => item.id !== test.id));
      else setTests(prev => prev.map(item => item.id === test.id ? { ...item, deletionRequestStatus: "pending", deletionReason: reason.trim() } : item));
      setNotice(response.data?.message || "Запрос отправлен администратору");
      await load();
    } catch (err) { setError(err.response?.data?.message || "Не удалось отправить запрос на удаление теста"); }
  };

  if (loading) return <main className="teacher-page"><div className="teacher-state">Загружаем тесты…</div></main>;
  return <main className="teacher-page"><div className="teacher-container">
    <div className="teacher-heading"><div><Breadcrumbs items={[{ label: "Кабинет преподавателя", to: "/teacher" }, { label: course?.title || "Курс", to: `/course/${courseId}` }, { label: "Тесты" }]} /><span className="teacher-eyebrow">УЧЕБНЫЕ МАТЕРИАЛЫ</span><h1>Тесты курса</h1><p>{course?.title}</p></div><button className="teacher-primary teacher-button" onClick={startCreate}>+ Создать тест</button></div>
    {error && <div className="teacher-alert">{error}</div>}{notice && <div className="teacher-notice">{notice}</div>}
    {form && <form className="teacher-test-form" onSubmit={save}>
      <div className="teacher-section-heading"><div><h2>{editingId ? "Редактирование теста" : "Новый тест"}</h2><p>Добавьте вопросы и отметьте правильные варианты ответов.</p></div><button type="button" className="teacher-text-button" onClick={() => setForm(null)}>Закрыть</button></div>
      <label>Название теста<input required value={form.title} onChange={e => patchForm("title", e.target.value)} placeholder="Например: Проверка знаний по Python" /></label>
      <label>Описание<textarea value={form.description} onChange={e => patchForm("description", e.target.value)} rows="2" placeholder="Краткая инструкция для студентов" /></label>
      <label>Привязка теста<select value={form.lessonId} onChange={e => patchForm("lessonId", e.target.value)}><option value="">Итоговый тест курса</option>{lessons.map(lesson => <option key={lesson.id} value={lesson.id}>Тест к уроку: {lesson.title}</option>)}</select><small>Итоговый тест учитывается отдельно и не привязывается к конкретному уроку.</small></label>
      <div className="teacher-test-settings"><label>Порог прохождения, %<input type="number" min="0" max="100" value={form.passingScore} onChange={e => patchForm("passingScore", e.target.value)} /></label><label>Максимум попыток<input type="number" min="1" value={form.maxAttempts} onChange={e => patchForm("maxAttempts", e.target.value)} placeholder="Без ограничений" /></label></div>
      {form.questions.map((question, qi) => <section className="teacher-question-editor" key={qi}><div className="teacher-question-heading"><h3>Вопрос {qi + 1}</h3>{form.questions.length > 1 && <button type="button" className="teacher-remove" onClick={() => patchForm("questions", form.questions.filter((_, i) => i !== qi))}>Удалить вопрос</button>}</div>
        <label>Текст вопроса<textarea required rows="2" value={question.text} onChange={e => patchQuestion(qi, "text", e.target.value)} placeholder="Введите вопрос" /></label>
        <div className="teacher-test-settings"><label>Тип вопроса<select value={question.type} onChange={e => patchQuestion(qi, "type", e.target.value)}><option value="single">Один правильный ответ</option><option value="multiple">Несколько правильных ответов</option></select></label><label>Баллы<input type="number" min="1" step="1" value={question.points} onChange={e => patchQuestion(qi, "points", e.target.value)} /></label></div>
        <div className="teacher-options"><span>Варианты ответов — отметьте правильные</span>{question.options.map((option, oi) => <div className="teacher-option-row" key={oi}><input type={question.type === "single" ? "radio" : "checkbox"} name={`correct-${qi}`} checked={option.isCorrect} onChange={e => setCorrect(qi, oi, e.target.checked)} aria-label="Правильный ответ" /><input required value={option.text} onChange={e => patchOption(qi, oi, "text", e.target.value)} placeholder={`Вариант ${oi + 1}`} />{question.options.length > 2 && <button type="button" className="teacher-remove" onClick={() => patchQuestion(qi, "options", question.options.filter((_, i) => i !== oi))}>×</button>}</div>)}<button type="button" className="teacher-add-option" onClick={() => patchQuestion(qi, "options", [...question.options, { text: "", isCorrect: false }])}>+ Добавить вариант</button></div>
      </section>)}
      <button type="button" className="teacher-secondary teacher-button" onClick={() => patchForm("questions", [...form.questions, blankQuestion()])}>+ Добавить вопрос</button>
      <p className="teacher-moderation-hint">После сохранения тест отправится администратору на проверку и станет доступен студентам после публикации.</p>
      <div className="teacher-form-footer"><button type="button" className="teacher-secondary teacher-button" onClick={() => setForm(null)}>Отмена</button><button className="teacher-primary teacher-button" disabled={saving}>{saving ? "Сохранение…" : "Сохранить тест"}</button></div>
    </form>}
    {!form && (tests.length === 0 ? <div className="teacher-empty"><h3>В этом курсе пока нет тестов</h3><p>Создайте первый тест, добавьте вопросы и варианты ответов.</p><button className="teacher-primary teacher-button" onClick={startCreate}>Создать первый тест</button></div> :
      <div className="teacher-course-list">{tests.map(test => <article className="teacher-course-card" key={test.id}><div className="teacher-course-title-row"><h3>{test.title}</h3><span className={`teacher-status ${test.reviewStatus === "approved" ? "published" : test.reviewStatus === "pending" ? "pending" : test.reviewStatus === "rejected" ? "rejected" : ""}`}>{test.deletionRequestStatus === "pending" ? "Ожидает удаления" : test.deletionRequestStatus === "rejected" ? "Запрос отклонён" : test.reviewStatus === "pending" ? "На модерации" : test.reviewStatus === "rejected" ? "Отклонён" : test.isPublished ? "Опубликован" : "Черновик"}</span></div><p className="teacher-test-description">{test.lessonId ? `Тест к уроку: ${lessons.find(lesson => lesson.id === test.lessonId)?.title || "урок"}` : "Итоговый тест курса"}</p><p className="teacher-test-description">{test.description || "Без описания"}</p>{test.moderationComment && <p className="teacher-moderation-comment">Комментарий модератора: {test.moderationComment}</p>}{test.deletionRequestStatus === "pending" && <p className="teacher-moderation-comment">Запрос на удаление отправлен администратору. Тест пока не удалён.</p>}{test.deletionRequestStatus === "rejected" && <p className="teacher-moderation-comment">Администратор отклонил запрос на удаление. Можно отправить его повторно.</p>}<div className="teacher-course-metrics"><span>{test.questions.length} вопросов</span><span>Порог: {test.passingScore}%</span><span>{test.maxAttempts ? `Попыток: ${test.maxAttempts}` : "Без лимита попыток"}</span></div><div className="teacher-course-actions"><button type="button" className="teacher-secondary teacher-button teacher-edit-test-button" disabled={test.deletionRequestStatus === "pending"} onClick={() => startEdit(test)}>Редактировать</button><button type="button" className="teacher-secondary teacher-button" onClick={()=>openStats(test.id)}>{statsId===test.id?"Скрыть статистику":"Статистика теста"}</button><button className="teacher-remove" disabled={test.deletionRequestStatus === "pending"} onClick={() => remove(test)}>{test.deletionRequestStatus === "pending" ? "Запрос отправлен" : test.deletionRequestStatus === "rejected" ? "Повторить запрос" : "Удалить"}</button></div>{statsId===test.id && <div style={{marginTop:16}}>{statsError?<p>{statsError}</p>:!stats?<p>Загрузка…</p>:<QuestionStatistics questions={stats.find(t=>t.id===test.id)?.questions||[]}/>}</div>}</article>)}</div>)}
  </div></main>;
}
