import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "./api";
import Breadcrumbs from "./Breadcrumbs";
import "./CourseDialogue.css";

export default function CourseDialogue() {
  const { courseId, studentId } = useParams();
  const isTeacher = Boolean(studentId);
  const [thread, setThread] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [pinningId, setPinningId] = useState(null);
  const messagesEndRef = useRef(null);

  const endpoint = isTeacher
    ? `/support/teacher/courses/${courseId}/students/${studentId}/messages`
    : `/support/courses/${courseId}/messages`;

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const { data } = await api.get(endpoint);
      setThread({ course: data.course, person: isTeacher ? data.student : data.teacher });
      setMessages(data.messages || []);
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Не удалось загрузить переписку");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [endpoint, isTeacher]);

  useEffect(() => {
    load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") load(true);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, messages[messages.length - 1]?.id, loading]);

  const send = async (event) => {
    event.preventDefault();
    const message = text.trim();
    if (!message || sending) return;
    setSending(true);
    setError("");
    try {
      const { data } = await api.post(endpoint, { message });
      setMessages(current => [...current, data.message]);
      setText("");
      await load(true);
    } catch (err) {
      setError(err.response?.data?.message || "Не удалось отправить сообщение");
    } finally {
      setSending(false);
    }
  };

  const togglePin = async (message) => {
    setPinningId(message.id);
    setError("");
    try {
      const { data } = await api.patch(`/support/teacher/courses/${courseId}/students/${studentId}/messages/${message.id}/pin`);
      setMessages(current => current.map(item => item.id === message.id ? data.message : item));
    } catch (err) {
      setError(err.response?.data?.message || "Не удалось закрепить сообщение");
    } finally {
      setPinningId(null);
    }
  };

  const back = isTeacher ? `/teacher/courses/${courseId}/students` : `/learn/${courseId}`;
  const personName = thread?.person?.nickname || thread?.person?.email || (isTeacher ? "Студент" : "Преподаватель");

  return <main className="course-dialogue-page"><div className="course-dialogue-container">
    <Breadcrumbs items={isTeacher
      ? [{ label: "Кабинет преподавателя", to: "/teacher" }, { label: thread?.course?.title || "Курс", to: back }, { label: "Диалог со студентом" }]
      : [{ label: "Мои курсы", to: "/my-courses" }, { label: thread?.course?.title || "Курс", to: back }, { label: "Преподаватель" }]} />
    <section className="course-dialogue-card">
      <header className="course-dialogue-header"><Link to={back} className="course-dialogue-back">← Назад</Link><div><span className="course-dialogue-eyebrow">ЛИЧНАЯ ПЕРЕПИСКА ПО КУРСУ</span><h1>{personName}</h1><p>{thread?.course?.title || "Загрузка курса…"}</p></div><span className="course-dialogue-avatar">{personName.slice(0,1).toUpperCase()}</span></header>
      {error && <div className="course-dialogue-error">{error}</div>}
      <div className="course-dialogue-messages">
        {loading ? <div className="course-dialogue-empty">Загружаем переписку…</div> : messages.length === 0
          ? <div className="course-dialogue-empty"><strong>Начните диалог</strong><span>Задайте вопрос по курсу или отправьте преподавателю сообщение.</span></div>
          : messages.map(message => {
            const mine = isTeacher ? message.senderRole === "teacher" : message.senderRole === "user";
            return <article key={message.id} className={`course-dialogue-message ${mine ? "mine" : "theirs"}`}>
              <span>{mine ? "Вы" : isTeacher ? "Студент" : "Преподаватель"}</span>
              {message.isPinned && <strong className="course-dialogue-pinned-label">📌 Важное сообщение</strong>}
              <p>{message.message}</p>
              {isTeacher && mine && <button type="button" className="course-dialogue-pin" disabled={pinningId === message.id} onClick={() => togglePin(message)}>{pinningId === message.id ? "Сохраняем…" : message.isPinned ? "Открепить" : "Закрепить"}</button>}
              <time dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}</time>
            </article>;
          })}
        <div ref={messagesEndRef} />
      </div>
      <form className="course-dialogue-compose" onSubmit={send}>
        <textarea value={text} onChange={event => setText(event.target.value)} maxLength={4000} rows={3} placeholder="Напишите сообщение…" />
        <div><small>{text.length}/4000</small><button className="course-dialogue-send" disabled={sending || !text.trim()}>{sending ? "Отправляем…" : "Отправить сообщение"}</button></div>
      </form>
    </section>
  </div></main>;
}
