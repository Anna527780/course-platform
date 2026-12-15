import QuestionStatistics from "./QuestionStatistics";
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "./api";
import Breadcrumbs from "./Breadcrumbs";
import { LessonContent } from "./LessonPage";
import "./LessonPage.css";
import "./StudentCoursePage.css";

const API_ORIGIN = (import.meta.env.VITE_API_URL || "https://course-platform-backend-k3j8.onrender.com/api").replace(/\/api\/?$/, "");
const mediaUrl = (value) => value && value.startsWith("/uploads/") ? API_ORIGIN + value : value;

export default function StudentLessonPage() {
  const { courseId, lessonId } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [activeTest, setActiveTest] = useState(null);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { const response = await api.get("/student/courses/" + courseId); setData(response.data); }
    catch (err) { setError(err.response?.data?.message || "Не удалось загрузить урок"); }
    finally { setLoading(false); }
  }, [courseId]);

  useEffect(() => { load(); }, [load]);

  const completeMaterial = async () => {
    setBusy(true); setError("");
    try { await api.post("/student/courses/" + courseId + "/lessons/" + lessonId + "/complete"); await load(); }
    catch (err) { setError(err.response?.data?.message || "Не удалось сохранить прогресс"); }
    finally { setBusy(false); }
  };

  const toggleAnswer = (question, optionId, checked) => setAnswers(current => {
    const selected = new Set(current[question.id] || []);
    if (question.type === "single") return { ...current, [question.id]: checked ? [optionId] : [] };
    if (checked) selected.add(optionId); else selected.delete(optionId);
    return { ...current, [question.id]: Array.from(selected) };
  });

  const submitTest = async (event) => {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await api.post("/student/tests/" + activeTest.id + "/submit", {
        answers: activeTest.questions.map(question => ({ questionId: question.id, selectedOptionIds: answers[question.id] || [] }))
      });
      setResult(response.data.result); await load();
    } catch (err) { setError(err.response?.data?.message || "Не удалось отправить ответы"); }
    finally { setBusy(false); }
  };

  if (loading) return <main className="student-course-page"><div className="student-state">Загружаем урок…</div></main>;
  if (!data) return <main className="student-course-page"><div className="student-state student-error"><h2>Не удалось открыть урок</h2><p>{error}</p><button onClick={load}>Повторить</button></div></main>;
  if (!data.enrollment) return <main className="student-course-page"><div className="student-state">Запишитесь на курс, чтобы открыть уроки.</div></main>;

  const lesson = data.lessons.find(item => String(item.id) === String(lessonId));
  if (!lesson) return <main className="student-course-page"><div className="student-state">Урок не найден или не опубликован.</div></main>;
  const tests = data.tests.filter(test => Number(test.lessonId) === Number(lesson.id));
  const attemptsFor = (testId) => data.attempts.filter(attempt => attempt.testId === testId);
  const allTestsPassed = tests.every(test => attemptsFor(test.id).some(attempt => attempt.passed));
  const fullyCompleted = lesson.materialCompleted && allTestsPassed;

  return <main className="student-course-page"><div className="student-course-container">
    <Breadcrumbs items={[{ label: "Мои курсы", to: "/my-courses" }, { label: data.course.title, to: "/learn/" + courseId }, { label: lesson.title }]} />
    <section className="student-section student-lesson-detail">
      <div className="student-section-title"><div><span className="student-eyebrow">УРОК</span><h1>{lesson.title}</h1><p>{fullyCompleted ? "Урок полностью пройден" : lesson.materialCompleted ? "Материал изучен — осталось пройти тест" : "Изучите материал и выполните проверку знаний."}</p></div></div>
      {error && <div className="student-alert">{error}</div>}
      <LessonContent content={lesson.textContent || ""} images={lesson.inlineImages || []} />
      {lesson.videoUrl && <div className="student-video">{lesson.videoUrl.startsWith("/uploads/") ? <video controls src={mediaUrl(lesson.videoUrl)} /> : <a href={lesson.videoUrl} target="_blank" rel="noreferrer">Открыть видеоурок</a>}</div>}
      <div className="student-lesson-completion">{lesson.materialCompleted ? <span className="student-completed-label">Материал отмечен как изученный</span> : <button className="student-primary" disabled={busy} onClick={completeMaterial}>{busy ? "Сохраняем…" : "Отметить материал изученным"}</button>}</div>
    </section>
    <section className="student-section"><div className="student-section-title"><div><h2>Тест по уроку</h2><p>Для полного завершения урока необходимо успешно пройти проверку.</p></div></div>
      {tests.length === 0 ? <div className="student-empty">К этому уроку тест не прикреплён. После отметки материала урок будет завершён.</div> :
        <div className="student-test-list">{tests.map(test => {
          const attempts = attemptsFor(test.id);
          const passed = attempts.some(attempt => attempt.passed);
          const exhausted = test.maxAttempts && attempts.length >= test.maxAttempts;
          return <article className="student-test-card" key={test.id}><div><h3>{test.title}</h3><p>{test.description || "Проверка знаний по материалу урока."}</p><div className="student-test-meta"><span>{test.questions.length} вопросов</span><span>Проходной балл: {test.passingScore}%</span><span>{attempts.length} попыток</span></div><div className={"student-last-result " + (passed ? "passed" : "failed")}>{passed ? "Тест пройден" : attempts.length ? "Последний результат: " + attempts[0].percentage + "%" : "Тест ещё не пройден"}</div></div><div style={{display:"flex",gap:8,flexWrap:"wrap"}}>{attempts.length>0 && <button className="student-secondary" onClick={()=>{setActiveTest(test);setResult({...attempts[0],passingScore:test.passingScore});}}>Посмотреть результаты</button>}<button className="student-primary" disabled={!lesson.materialCompleted || !!passed || !!exhausted} onClick={() => { setActiveTest(test); setAnswers({}); setResult(null); }}>{passed ? "Пройден" : !lesson.materialCompleted ? "Сначала изучите урок" : exhausted ? "Попытки закончились" : attempts.length ? "Повторить тест" : "Начать тест"}</button></div></article>;
        })}</div>}
      {fullyCompleted && <div className="student-notice">Урок полностью завершён. Отличная работа!</div>}
    </section>
    <div className="student-lesson-navigation"><Link className="student-secondary" to={"/learn/" + courseId}>Вернуться к программе курса</Link></div>
    {activeTest && <div className="student-modal-backdrop"><section className="student-test-modal" role="dialog" aria-modal="true" aria-label={activeTest.title}>
      <div className="student-modal-heading"><div><span className="student-eyebrow">ТЕСТИРОВАНИЕ</span><h2>{activeTest.title}</h2><p>{activeTest.description}</p></div><button className="student-modal-close" onClick={() => setActiveTest(null)} aria-label="Закрыть">×</button></div>
      {result ? <div className="student-result-panel"><div className={"student-result-icon " + (result.passed ? "passed" : "failed")}>{result.passed ? "✓" : "!"}</div><h3>{result.passed ? "Тест успешно пройден!" : "Тест не пройден"}</h3><strong>{result.percentage}%</strong><p>Баллы: {result.score} из {result.maxScore}. Проходной балл: {result.passingScore}%.</p><QuestionStatistics questions={data.questionStats?.[activeTest.id] || []} test={activeTest} result={result}/><button className="student-primary" onClick={() => setActiveTest(null)}>Вернуться к уроку</button></div> :
        <form onSubmit={submitTest}><div className="student-test-instructions">Вопросов: {activeTest.questions.length} · Проходной балл: {activeTest.passingScore}%</div>
          {activeTest.questions.map((question, index) => <fieldset className="student-question" key={question.id}><legend>{index + 1}. {question.text}</legend><small>{question.type === "single" ? "Выберите один ответ" : "Выберите все подходящие ответы"} · {question.points} балл(ов)</small>
            {question.options.map(option => <label className="student-answer-option" key={option.id}><input type={question.type === "single" ? "radio" : "checkbox"} name={"question-" + question.id} checked={(answers[question.id] || []).includes(option.id)} onChange={e => toggleAnswer(question, option.id, e.target.checked)} /><span>{option.text}</span></label>)}
          </fieldset>)}
          <div className="student-modal-footer"><button type="button" className="student-secondary" onClick={() => setActiveTest(null)}>Отмена</button><button className="student-primary" disabled={busy}>{busy ? "Проверяем…" : "Отправить ответы"}</button></div>
        </form>}
    </section></div>}
  </div></main>;
}
