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
  const [contextMenu, setContextMenu] = useState(null);
  const [reactionBusy, setReactionBusy] = useState(false);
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

  useEffect(() => {
    const close = () => setContextMenu(null);
    const escape = event => { if (event.key === "Escape") close(); };
    window.addEventListener("click", close);
    window.addEventListener("scroll", close, true);
    window.addEventListener("keydown", escape);
    return () => { window.removeEventListener("click", close); window.removeEventListener("scroll", close, true); window.removeEventListener("keydown", escape); };
  }, []);

  const togglePin = async (message) => {
    setContextMenu(null);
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

  const toggleReaction = async (message, emoji) => {
    setReactionBusy(true);
    setContextMenu(null);
    setError("");
    try {
      const url = isTeacher
        ? `/support/teacher/courses/${courseId}/students/${studentId}/messages/${message.id}/reactions`
        : `/support/courses/${courseId}/messages/${message.id}/reactions`;
      const { data } = await api.patch(url, { emoji });
      setMessages(current => current.map(item => item.id === message.id ? data.message : item));
    } catch (err) {
      setError(err.response?.data?.message || "Не удалось сохранить реакцию");
    } finally { setReactionBusy(false); }
  };

  const openMessageMenu = (event, message) => {
    event.preventDefault();
    event.stopPropagation();
    setContextMenu({ message, x: Math.min(event.clientX, window.innerWidth - 230), y: Math.min(event.clientY, window.innerHeight - 190) });
  };

  const back = isTeacher ? `/teacher/courses/${courseId}/students` : `/learn/${courseId}`;
  const personName = thread?.person?.nickname || thread?.person?.email || (isTeacher ? "Студент" : "Преподаватель");
  const orderedMessages = [...messages].sort((a, b) => Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned)) || new Date(a.createdAt) - new Date(b.createdAt));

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
          : orderedMessages.map(message => {
            const mine = isTeacher ? message.senderRole === "teacher" : message.senderRole === "user";
            return <article key={message.id} onContextMenu={event => openMessageMenu(event, message)} className={`course-dialogue-message ${mine ? "mine" : "theirs"} ${message.isPinned ? "is-pinned" : ""}`} title="Правый клик — действия с сообщением">
              <span>{mine ? "Вы" : isTeacher ? "Студент" : "Преподаватель"}</span>
              {message.isPinned && <span className="course-dialogue-pin-indicator" title="Закреплено">📌</span>}
              <p>{message.message}</p>
              {Array.isArray(message.reactions) && message.reactions.length > 0 && <div className="course-dialogue-reactions">{["👍","❤️","😂","👏","🙏"].map(emoji => { const group = message.reactions.filter(item => item.emoji === emoji); return group.length ? <button type="button" key={emoji} className={group.some(item => item.mine) ? "active" : ""} disabled={reactionBusy} onClick={() => toggleReaction(message, emoji)}>{emoji}<span>{group.length}</span></button> : null; })}</div>}
              <time dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}</time>
            </article>;
          })}
        <div ref={messagesEndRef} />
      </div>
      {contextMenu && <div className="course-dialogue-context-menu" style={{ left: contextMenu.x, top: contextMenu.y }} onClick={event => event.stopPropagation()}>
        <div className="course-dialogue-context-title">Реакция</div>
        <div className="course-dialogue-context-emojis">{["👍","❤️","😂","👏","🙏"].map(emoji => <button type="button" key={emoji} disabled={reactionBusy} onClick={() => toggleReaction(contextMenu.message, emoji)}>{emoji}</button>)}</div>
        {isTeacher && contextMenu.message.senderRole === "teacher" && <button type="button" className="course-dialogue-context-action" disabled={pinningId === contextMenu.message.id} onClick={() => togglePin(contextMenu.message)}>{contextMenu.message.isPinned ? "Открепить сообщение" : "📌 Закрепить сообщение"}</button>}
      </div>}
      <form className="course-dialogue-compose" onSubmit={send}>
        <textarea value={text} onChange={event => setText(event.target.value)} maxLength={4000} rows={3} placeholder="Напишите сообщение…" />
        <div><small>{text.length}/4000</small><button className="course-dialogue-send" disabled={sending || !text.trim()}>{sending ? "Отправляем…" : "Отправить сообщение"}</button></div>
      </form>
    </section>
  </div></main>;
}
