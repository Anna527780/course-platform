import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import api from "./api";
import Avatar from "./Avatar";
import DialogueEmoji, {EmojiGlyph, EmojiText} from "./DialogueEmoji";
import "./CourseDialogue.css";

export default function CourseDialogue() {
  const { courseId, studentId, personId } = useParams();
  const location = useLocation();
  const direct = Boolean(personId);
  const isTeacher = Boolean(studentId);
  const [thread, setThread] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [contextMenu, setContextMenu] = useState(null);
  const [reactionBusy, setReactionBusy] = useState(false);
  const [file,setFile]=useState(null);
  const [stickersOpen,setStickersOpen]=useState(false);
  const fileInput=useRef(null);
  const messagesEndRef = useRef(null);

  const endpoint = direct ? `/support/direct/${personId}/messages` : isTeacher
    ? `/support/teacher/courses/${courseId}/students/${studentId}/messages`
    : `/support/courses/${courseId}/messages`;

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const { data } = await api.get(endpoint);
      setThread({ course: data.course, person: direct ? data.person : isTeacher ? data.student : data.teacher, currentUserId: data.currentUserId });
      setMessages(data.messages || []);
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Не удалось загрузить переписку");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [endpoint, isTeacher, direct]);

  useEffect(() => {
    load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") load(true);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    const panel=messagesEndRef.current?.parentElement;
    if(panel) panel.scrollTop=panel.scrollHeight;
  }, [messages.length, messages[messages.length - 1]?.id, loading]);

  const send = async (event, sticker = null) => {
    event.preventDefault();
    const message = text.trim();
    if ((!message && !file && !sticker) || sending) return;
    setSending(true);
    setError("");
    try {
      const payload=new FormData(); payload.append("message",sticker?"":message); if(sticker) payload.append("sticker",sticker); else if(file) payload.append("attachment",file);
      const { data } = await api.post(endpoint, payload,{headers:{"Content-Type":"multipart/form-data"}});
      setMessages(current => [...current, data.message]);
      if(!sticker){setText("");setFile(null);} setStickersOpen(false);
      await load(true);
    } catch (err) {
      setError(err.response?.data?.message || "Не удалось отправить сообщение");
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    const close = () => setContextMenu(null);
    const escape = event => { if (event.key === "Escape") {close();setStickersOpen(false);} };
    window.addEventListener("click", close);
    window.addEventListener("scroll", close, true);
    window.addEventListener("keydown", escape);
    return () => { window.removeEventListener("click", close); window.removeEventListener("scroll", close, true); window.removeEventListener("keydown", escape); };
  }, []);

  const toggleReaction = async (message, emoji) => {
    setReactionBusy(true);
    setContextMenu(null);
    setError("");
    try {
      const url = direct ? (message.source === "course" ? (thread?.person?.role === "user" ? `/support/teacher/courses/${message.courseId}/students/${personId}/messages/${message.originalId}/reactions` : `/support/courses/${message.courseId}/messages/${message.originalId}/reactions`) : `${endpoint}/${message.id}/reactions`) : isTeacher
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

  const back = direct ? "/messages" : isTeacher ? `/teacher/courses/${courseId}/students` : `/learn/${courseId}`;
  const personName = thread?.person?.nickname || thread?.person?.email || (isTeacher ? "Студент" : "Преподаватель");

  return <main className="course-dialogue-page"><div className="course-dialogue-container">

    <section className="course-dialogue-card">
      <header className="course-dialogue-header"><Link to={location.state?.returnTo || "/messages"} className="course-dialogue-back" aria-label="Назад"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m12 5-7 7 7 7M5 12h14"/></svg></Link><Avatar src={thread?.person?.avatar} size={44}/><div><h1>{personName}</h1><p>{direct ? (thread?.person?.role === "teacher" ? "Преподаватель" : thread?.person?.role === "admin" ? "Администратор" : "Студент") : `${isTeacher ? "Студент" : "Преподаватель"} · ${thread?.course?.title || "Загрузка курса…"}`}</p></div>{!direct && <Link className="course-dialogue-course-link" to={back}>К курсу</Link>}</header>
      {error && <div className="course-dialogue-error">{error}</div>}
      <div className="course-dialogue-messages">
        {loading ? <div className="course-dialogue-empty">Загружаем переписку…</div> : messages.length === 0
          ? <div className="course-dialogue-empty"><strong>Начните диалог</strong><span>Задайте вопрос по курсу или отправьте преподавателю сообщение.</span></div>
          : messages.map((message,index) => {
            const mine = direct ? Number(message.senderId) === Number(thread?.currentUserId) : isTeacher ? message.senderRole === "teacher" : message.senderRole === "user";
            const day = new Date(message.createdAt).toLocaleDateString("ru-RU");
            const newDay = index===0 || day!==new Date(messages[index-1].createdAt).toLocaleDateString("ru-RU");
            return <div className="course-dialogue-group" key={message.id}>{newDay&&<div className="course-dialogue-date">{day}</div>}<article onContextMenu={event => openMessageMenu(event, message)} className={`course-dialogue-message ${mine ? "mine" : "theirs"}`} title="Правый клик — действия с сообщением">
              {message.sticker && <div className="dialogue-sticker"><EmojiGlyph value={message.sticker}/></div>}
              {message.attachment && (message.attachment.mime?.startsWith("image/") ? <a download={message.attachment.name} href={`data:${message.attachment.mime};base64,${message.attachment.data}`}><img className="dialogue-image" alt={message.attachment.name} src={`data:${message.attachment.mime};base64,${message.attachment.data}`}/></a> : <a className="dialogue-file" download={message.attachment.name} href={`data:application/octet-stream;base64,${message.attachment.data}`}>↓ {message.attachment.name}</a>)}
              {message.message && <p><EmojiText value={message.message}/></p>}
              {Array.isArray(message.reactions) && message.reactions.length > 0 && <div className="course-dialogue-reactions">{["👍","❤️","😂","👏","🙏"].map(emoji => { const group = message.reactions.filter(item => item.emoji === emoji); return group.length ? <button type="button" key={emoji} className={group.some(item => item.mine) ? "active" : ""} disabled={reactionBusy} onClick={() => toggleReaction(message, emoji)}><EmojiGlyph value={emoji}/><span>{group.length}</span></button> : null; })}</div>}
              <time dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleString("ru-RU", { hour: "2-digit", minute: "2-digit" })}</time>
            </article></div>;
          })}
        <div ref={messagesEndRef} />
      </div>
      {contextMenu && <div className="course-dialogue-context-menu" style={{ left: contextMenu.x, top: contextMenu.y }} onClick={event => event.stopPropagation()}>
        <div className="course-dialogue-context-title">Реакция</div>
        <div className="course-dialogue-context-emojis">{["👍","❤️","😂","👏","🙏"].map(emoji => <button type="button" key={emoji} disabled={reactionBusy} onClick={() => toggleReaction(contextMenu.message, emoji)}><EmojiGlyph value={emoji}/></button>)}</div>
      </div>}
      {file&&<div className="dialogue-selected-file">{file.name}<button type="button" onClick={()=>setFile(null)}>×</button></div>}
      <form className="course-dialogue-compose" onSubmit={send}>
        <input ref={fileInput} type="file" hidden accept=".png,.jpg,.jpeg,.webp,.gif,.pdf,.docx,.xlsx,.pptx,.txt,.zip" onChange={e=>{const f=e.target.files?.[0];if(f){if(f.size>5*1024*1024)setError("Максимальный размер файла — 5 МБ");else setFile(f);}e.target.value="";}}/>
        <button type="button" className="dialogue-tool" aria-label="Прикрепить файл" onClick={()=>fileInput.current?.click()}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M8 13l7-7a4 4 0 015 5l-9 9a6 6 0 01-8-8l9-9M8 13a2 2 0 003 3l7-7"/></svg></button>
        <button type="button" className="dialogue-tool" aria-label="Выбрать эмодзи" title="Выбрать эмодзи" aria-expanded={stickersOpen} onClick={()=>setStickersOpen(v=>!v)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8 14.5a4.5 4.5 0 0 0 8 0"/><circle cx="9" cy="9" r=".7" fill="currentColor"/><circle cx="15" cy="9" r=".7" fill="currentColor"/></svg></button>
        {stickersOpen&&<DialogueEmoji disabled={sending} onEmoji={emoji=>setText(current=>(current+emoji).slice(0,4000))} onSticker={send}/>}
        <div className="dialogue-input-wrap"><div className="dialogue-input-preview" aria-hidden="true"><EmojiText value={text}/></div><textarea value={text} onScroll={e=>{const preview=e.currentTarget.previousElementSibling;preview.scrollTop=e.currentTarget.scrollTop;preview.scrollLeft=e.currentTarget.scrollLeft;}} onChange={event => setText(event.target.value)} maxLength={4000} rows={1} placeholder="Напишите сообщение…" onKeyDown={event=>{if(event.key==="Enter"&&!event.shiftKey&&!event.nativeEvent.isComposing){event.preventDefault();if(!event.repeat && !event.currentTarget.form?.querySelector('button[type="submit"]')?.disabled)event.currentTarget.form?.requestSubmit();}}} /></div>
        <div><button className="course-dialogue-send" aria-label="Отправить" disabled={sending || (!text.trim()&&!file)}><svg viewBox="0 0 24 24" fill="currentColor"><path d="M2 3l20 9-20 9 4-8 10-1-10-1z"/></svg></button></div>
      </form>
    </section>
  </div></main>;
}
