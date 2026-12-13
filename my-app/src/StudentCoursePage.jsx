import QuestionStatistics from "./QuestionStatistics";
import Avatar from "./Avatar";
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "./api";
import Chat from "./Chat";
import "./StudentCoursePage.css";
import Breadcrumbs from "./Breadcrumbs";

const API_ORIGIN = (import.meta.env.VITE_API_URL || "http://localhost:3000/api").replace(/\/api\/?$/, "");
const mediaUrl = (value) => value?.startsWith("/uploads/") ? `${API_ORIGIN}${value}` : value;

export default function StudentCoursePage() {
  const { courseId } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [activeTest, setActiveTest] = useState(null);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [courseUnreadCount, setCourseUnreadCount] = useState(0);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await api.get(`/student/courses/${courseId}`);
      setData(response.data);
      try {
        const unread = await api.get("/support/unread-count");
        setCourseUnreadCount(Number(unread.data.courseCounts?.[courseId]) || 0);
      } catch { setCourseUnreadCount(0); }
    } catch (err) {
      setError(err.response?.data?.message || "Не удалось загрузить курс");
    } finally { setLoading(false); }
  }, [courseId]);

  useEffect(() => { load(); }, [load]);

  const enroll = async () => {
    setBusy(true); setError("");
    try { await api.post(`/student/courses/${courseId}/enroll`); await load(); }
    catch (err) { setError(err.response?.data?.message || "Не удалось записаться на курс"); }
    finally { setBusy(false); }
  };

  const completeLesson = async (lessonId) => {
    setBusy(true); setError("");
    try {
      await api.post(`/student/courses/${courseId}/lessons/${lessonId}/complete`);
      await load();
    } catch (err) { setError(err.response?.data?.message || "Не удалось сохранить прогресс"); }
    finally { setBusy(false); }
  };

  const openTest = (test) => { setActiveTest(test); setAnswers({}); setResult(null); };
  const toggleAnswer = (question, optionId, checked) => {
    setAnswers(current => {
      const selected = new Set(current[question.id] || []);
      if (question.type === "single") return { ...current, [question.id]: checked ? [optionId] : [] };
      if (checked) selected.add(optionId); else selected.delete(optionId);
      return { ...current, [question.id]: [...selected] };
    });
  };

  const submitTest = async (event) => {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      const payload = {
        answers: activeTest.questions.map(question => ({
          questionId: question.id,
          selectedOptionIds: answers[question.id] || [],
        })),
      };
      const response = await api.post(`/student/tests/${activeTest.id}/submit`, payload);
      setResult(response.data.result);
      await load();
    } catch (err) { setError(err.response?.data?.message || "Не удалось отправить ответы"); }
    finally { setBusy(false); }
  };

  if (loading) return <main className="student-course-page"><div className="student-state">Загружаем курс…</div></main>;
  if (error && !data) return <main className="student-course-page"><div className="student-state student-error"><h2>Не удалось открыть курс</h2><p>{error}</p><div className="course-error-actions"><button type="button" onClick={load}>Повторить</button><Link to="/">К списку курсов</Link></div></div></main>;
  if (!data) return null;

  const { course, enrollment, lessons, tests, attempts, progress, completedAt, averageTestScore, certificateIssued } = data;
  const attemptsFor = (testId) => attempts.filter(attempt => attempt.testId === testId);
  const passedCount = tests.filter(test => attemptsFor(test.id).some(attempt => attempt.passed)).length;
  const completedCount = lessons.filter(lesson => lesson.completed).length;

  return <main className="student-course-page"><div className="student-course-container">
    <Breadcrumbs items={enrollment ? [{ label: "Мои курсы", to: "/my-courses" }, { label: course.title }] : [{ label: "Каталог курсов", to: "/" }, { label: course.title }]} />
    <section className="student-course-hero">
      <div className="student-course-intro">{course.imageUrl && <img className="student-course-cover" src={mediaUrl(course.imageUrl)} alt="" />}<div><span className="student-eyebrow">ОБУЧЕНИЕ</span><h1>{course.title}</h1><p>{course.description}</p>{data.teacher && <div className="course-teacher-person"><Avatar src={data.teacher.avatar}/><span>Преподаватель: <strong>{data.teacher.nickname?.trim() || data.teacher.email || "Преподаватель курса"}</strong></span></div>}</div></div>
      {enrollment && <div className="student-progress-summary"><strong>{progress}%</strong><span>пройдено</span><div className="student-progress-bar"><i style={{ width: `${progress}%` }} /></div><small>Уроки: {completedCount} из {lessons.length}</small><small>Тесты: {passedCount} из {tests.length}</small></div>}
    </section>

    {error && <div className="student-alert">{error}</div>}
    {enrollment?.status === "completed" && <section className="student-completion-summary">
      <div><span>КУРС ЗАВЕРШЁН</span><strong>{completedAt ? new Date(completedAt).toLocaleDateString("ru-RU") : "Дата не указана"}</strong><small>Дата завершения обучения</small></div>
      <div><span>ИТОГОВЫЙ РЕЗУЛЬТАТ</span><strong>{averageTestScore === null ? "—" : averageTestScore + "%"}</strong><small>Средний результат успешно сданных тестов</small></div>
      <div className="student-completion-certificate">{certificateIssued ? <Link to="/profile/certificates">Открыть сертификаты</Link> : <span>Сертификат будет доступен после оформления администратором</span>}</div>
    </section>}
    {enrollment && <div className="student-chat-toggle"><Link className="student-secondary student-teacher-contact" to={data.teacher?.id ? `/messages/direct/${data.teacher.id}` : `/learn/${courseId}/chat`}>Написать преподавателю{courseUnreadCount > 0 && <span className="student-unread-badge">{courseUnreadCount > 99 ? "99+" : courseUnreadCount}</span>}</Link><Link className="student-secondary" to={data.teacher?.id ? `/messages/direct/${data.teacher.id}` : `/learn/${courseId}/chat`}>Открыть переписку</Link></div>}

    {!enrollment ? <section className="student-enroll-card"><div className="student-enroll-icon">✦</div><h2>Начните обучение</h2><p>Запишитесь на курс, чтобы открыть уроки, проходить тесты и отслеживать личный прогресс.</p><button className="student-primary" onClick={enroll} disabled={busy}>{busy ? "Записываем…" : "Записаться на курс"}</button></section> :
      <>
        <section className="student-section"><div className="student-section-title"><div><h2>Программа курса</h2><p>Изучайте материалы последовательно и отмечайте завершённые уроки.</p></div><span className="student-count">{lessons.length} уроков</span></div>
          {lessons.length === 0 ? <div className="student-empty">Преподаватель ещё не опубликовал уроки.</div> :
            <div className="student-lesson-list">{lessons.map((lesson, index) => <article key={lesson.id} className="student-lesson-group"><Link className="student-lesson-card student-lesson-card-link" to={`/learn/${courseId}/lessons/${lesson.id}`}>
              {lesson.imageUrl && <img src={mediaUrl(lesson.imageUrl)} alt="" style={{width:116,height:74,objectFit:"cover",borderRadius:9,flexShrink:0}} />}
              <div className={`student-lesson-number ${lesson.completed ? "done" : ""}`}>{lesson.completed ? "✓" : String(index + 1).padStart(2, "0")}</div>
              <div className="student-lesson-body"><h3>{lesson.title}</h3>
                <p className="student-lesson-text">{lesson.completed ? "Урок полностью пройден" : lesson.materialCompleted ? "Материал изучен — осталось пройти тест" : "Откройте урок, чтобы изучить материал"}</p>
                
              </div><span className="student-lesson-open">Открыть урок</span>
            </Link>{tests.filter(test => test.lessonId === lesson.id).map(test => { const history = attemptsFor(test.id); const passed = history.some(a => a.passed); const exhausted = test.maxAttempts && history.length >= test.maxAttempts; return <div className="student-test-card" key={test.id} style={{margin:"8px 0 12px 24px"}}><div><h3>Тест: {test.title}</h3><div className="student-test-meta"><span>{test.questions.length} вопросов</span><span>Проходной балл: {test.passingScore}%</span><span>{passed ? "Сдан" : history.length ? "Не сдан" : "Не начат"}</span></div>{history.length > 0 && <div className="student-last-result">Последний результат: {history[0].percentage}%</div>}</div><div style={{display:"flex",gap:8,flexWrap:"wrap"}}>{history.length>0 && <button className="student-secondary" onClick={()=>{setActiveTest(test);setResult({...history[0],passingScore:test.passingScore});}}>Посмотреть результаты</button>}<button className="student-primary" disabled={!lesson.materialCompleted || !!passed || !!exhausted} onClick={() => openTest(test)}>{passed ? "Пройден" : exhausted ? "Попытки закончились" : !lesson.materialCompleted ? "Сначала изучите урок" : history.length ? "Пройти ещё раз" : "Начать тест"}</button></div></div>; })}</article>)}</div>}
        </section>

        <section className="student-section"><div className="student-section-title"><div><h2>Итоговое тестирование</h2><p>Проверьте знания по всему курсу.</p></div><span className="student-count">{tests.filter(test => !test.lessonId).length} тестов</span></div>
          {tests.filter(test => !test.lessonId).length === 0 ? <div className="student-empty">Итоговый тест пока не опубликован.</div> :
            <div className="student-test-list">{tests.filter(test => !test.lessonId).map(test => {
              const testAttempts = attemptsFor(test.id);
              const latest = testAttempts[0];
              const exhausted = test.maxAttempts && testAttempts.length >= test.maxAttempts;
              return <article className="student-test-card" key={test.id}><div><h3>{test.title}</h3><p>{test.description || "Проверьте свои знания по материалам курса."}</p><div className="student-test-meta"><span>{test.questions.length} вопросов</span><span>Для прохождения: {test.passingScore}%</span><span>{test.maxAttempts ? `Попыток: ${testAttempts.length}/${test.maxAttempts}` : `${testAttempts.length} попыток`}</span></div>{latest && <div className={`student-last-result ${latest.passed ? "passed" : "failed"}`}>Последний результат: {latest.percentage}% — {latest.passed ? "пройден" : "не пройден"}</div>}</div><div style={{display:"flex",gap:8,flexWrap:"wrap"}}>{latest && <button className="student-secondary" onClick={()=>{setActiveTest(test);setResult({...latest,passingScore:test.passingScore});}}>Посмотреть результаты</button>}<button className="student-primary" disabled={!!exhausted} onClick={() => openTest(test)}>{exhausted ? "Попытки закончились" : testAttempts.length ? "Пройти ещё раз" : "Начать тест"}</button></div></article>;
            })}</div>}
        </section>
      </>}

    {enrollment && chatOpen && <Chat key={course.id} courseId={course.id} courseTitle={course.title} userEmail="" onClose={() => setChatOpen(false)} />}

    {activeTest && <div className="student-modal-backdrop"><section className="student-test-modal" role="dialog" aria-modal="true" aria-label={activeTest.title}>
      <div className="student-modal-heading"><div><span className="student-eyebrow">ТЕСТИРОВАНИЕ</span><h2>{activeTest.title}</h2><p>{activeTest.description}</p></div><button className="student-modal-close" onClick={() => setActiveTest(null)} aria-label="Закрыть">×</button></div>
      {result ? <div className="student-result-panel"><div className={`student-result-icon ${result.passed ? "passed" : "failed"}`}>{result.passed ? "✓" : "!"}</div><h3>{result.passed ? "Тест успешно пройден!" : "Пока не получилось"}</h3><strong>{result.percentage}%</strong><p>Правильных баллов: {result.score} из {result.maxScore}. Проходной балл: {result.passingScore}%.</p><div className="student-answer-review">{result.answers.map(answer => <span className={answer.isCorrect ? "correct" : "incorrect"} key={answer.questionId}>{answer.isCorrect ? "✓" : "✕"} Вопрос {activeTest.questions.findIndex(q => q.id === answer.questionId) + 1}</span>)}</div><QuestionStatistics questions={data.questionStats?.[activeTest.id] || []} test={activeTest} result={result}/><button className="student-primary" onClick={() => setActiveTest(null)}>Вернуться к курсу</button></div> :
        <form onSubmit={submitTest}><div className="student-test-instructions">Вопросов: {activeTest.questions.length} · Проходной балл: {activeTest.passingScore}%</div>
          {activeTest.questions.map((question, index) => <fieldset className="student-question" key={question.id}><legend>{index + 1}. {question.text}</legend><small>{question.type === "single" ? "Выберите один ответ" : "Выберите все подходящие ответы"} · {question.points} балл(ов)</small>
            {question.options.map(option => <label className="student-answer-option" key={option.id}><input type={question.type === "single" ? "radio" : "checkbox"} name={`question-${question.id}`} checked={(answers[question.id] || []).includes(option.id)} onChange={e => toggleAnswer(question, option.id, e.target.checked)} /><span>{option.text}</span></label>)}
          </fieldset>)}
          <div className="student-modal-footer"><button type="button" className="student-secondary" onClick={() => setActiveTest(null)}>Отмена</button><button className="student-primary" disabled={busy}>{busy ? "Проверяем…" : "Отправить ответы"}</button></div>
        </form>}
    </section></div>}
  </div></main>;
}
