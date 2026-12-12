import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  createLesson,
  deleteLesson,
  fetchLessons,
  fetchProfile,
  updateLesson,
} from "./api";
import "./LessonPage.css";
import Breadcrumbs from "./Breadcrumbs";

const API_ORIGIN = (import.meta.env.VITE_API_URL || "http://localhost:3000/api")
  .replace(/\/api\/?$/, "");

const mediaUrl = (value) =>
  value?.startsWith("/uploads/") ? `${API_ORIGIN}${value}` : value;

const getVideoEmbedUrl = (url) => {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes("youtu.be")) {
      return `https://www.youtube-nocookie.com/embed/${parsed.pathname.slice(1)}`;
    }
    if (parsed.hostname.includes("youtube.com")) {
      const id = parsed.searchParams.get("v");
      return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
    }
    if (parsed.hostname.includes("vimeo.com")) {
      const id = parsed.pathname.split("/").filter(Boolean).pop();
      return id ? `https://player.vimeo.com/video/${id}` : null;
    }
  } catch {
    return null;
  }
  return null;
};

function renderInline(text, keyPrefix = "inline") {
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
  return text.split(pattern).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={`${keyPrefix}-${index}`}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return <code className="lesson-inline-code" key={`${keyPrefix}-${index}`}>{part.slice(1, -1)}</code>;
    }
    if (part.startsWith("*") && part.endsWith("*")) {
      return <em key={`${keyPrefix}-${index}`}>{part.slice(1, -1)}</em>;
    }
    return part;
  });
}

export function LessonContent({ content, images = [] }) {
  const lines = (content || "").replace(/\r\n/g, "\n").split("\n");
  const blocks = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) {
      index += 1;
      continue;
    }

    const codeStart = line.match(/^\s*```([\w+-]*)\s*$/);
    if (codeStart) {
      const codeLines = [];
      index += 1;
      while (index < lines.length && !/^\s*```\s*$/.test(lines[index])) {
        codeLines.push(lines[index]);
        index += 1;
      }
      if (index < lines.length) index += 1;
      blocks.push(
        <CodeExample key={`code-${blocks.length}`} language={codeStart[1] || "Код"} code={codeLines.join("\n")} />,
      );
      continue;
    }

    const imageMatch = line.trim().match(/^\{\{image:(\d+)\}\}$/);
    if (imageMatch) {
      const imageIndex = Number(imageMatch[1]);
      const image = images[imageIndex];
      if (image) {
        const src = typeof image === "string" ? image : image.url;
        blocks.push(
          <figure className="lesson-inline-figure" key={`image-${imageIndex}-${blocks.length}`}>
            <img src={mediaUrl(src)} alt={`Иллюстрация ${imageIndex + 1}`} />
            <figcaption>Иллюстрация к уроку</figcaption>
          </figure>,
        );
      }
      index += 1;
      continue;
    }

    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      const Tag = heading[1].length === 1 ? "h2" : heading[1].length === 2 ? "h3" : "h4";
      blocks.push(<Tag className="lesson-content-heading" key={`heading-${blocks.length}`}>{renderInline(heading[2])}</Tag>);
      index += 1;
      continue;
    }

    const definition = line.match(/^>\s*(?:Определение|Важно|Обратите внимание):?\s*(.*)$/i);
    if (definition) {
      const calloutLines = [definition[1]];
      index += 1;
      while (index < lines.length && /^>\s?/.test(lines[index])) {
        calloutLines.push(lines[index].replace(/^>\s?/, ""));
        index += 1;
      }
      blocks.push(
        <aside className="lesson-callout" key={`callout-${blocks.length}`}>
          <strong>Ключевой момент</strong>
          <p>{calloutLines.map((item, itemIndex) => <span key={itemIndex}>{renderInline(item)}{itemIndex < calloutLines.length - 1 ? <br /> : null}</span>)}</p>
        </aside>,
      );
      continue;
    }

    if (/^[-*]\s+/.test(line)) {
      const items = [];
      while (index < lines.length && /^[-*]\s+/.test(lines[index])) {
        items.push(lines[index].replace(/^[-*]\s+/, ""));
        index += 1;
      }
      blocks.push(<ul className="lesson-content-list" key={`ul-${blocks.length}`}>{items.map((item, itemIndex) => <li key={itemIndex}>{renderInline(item)}</li>)}</ul>);
      continue;
    }

    if (/^\d+[.)]\s+/.test(line)) {
      const items = [];
      while (index < lines.length && /^\d+[.)]\s+/.test(lines[index])) {
        items.push(lines[index].replace(/^\d+[.)]\s+/, ""));
        index += 1;
      }
      blocks.push(<ol className="lesson-content-list" key={`ol-${blocks.length}`}>{items.map((item, itemIndex) => <li key={itemIndex}>{renderInline(item)}</li>)}</ol>);
      continue;
    }

    if (/^>\s?/.test(line)) {
      const quote = [];
      while (index < lines.length && /^>\s?/.test(lines[index])) {
        quote.push(lines[index].replace(/^>\s?/, ""));
        index += 1;
      }
      blocks.push(<blockquote className="lesson-quote" key={`quote-${blocks.length}`}>{quote.map((item, itemIndex) => <p key={itemIndex}>{renderInline(item)}</p>)}</blockquote>);
      continue;
    }

    const paragraph = [line];
    index += 1;
    while (
      index < lines.length &&
      lines[index].trim() &&
      !/^\s*```[\w+-]*\s*$/.test(lines[index]) &&
      !/^\{\{image:\d+\}\}$/.test(lines[index].trim()) &&
      !/^#{1,3}\s+/.test(lines[index]) &&
      !/^[-*]\s+/.test(lines[index]) &&
      !/^\d+[.)]\s+/.test(lines[index]) &&
      !/^>\s?/.test(lines[index])
    ) {
      paragraph.push(lines[index]);
      index += 1;
    }
    blocks.push(<p className="lesson-paragraph" key={`paragraph-${blocks.length}`}>{paragraph.map((item, itemIndex) => <span key={itemIndex}>{renderInline(item, `p-${blocks.length}-${itemIndex}`)}{itemIndex < paragraph.length - 1 ? " " : ""}</span>)}</p>);
  }

  return <div className="lesson-rich-content">{blocks}</div>;
}

function CodeExample({ language, code }) {
  const [copied, setCopied] = useState(false);
  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="lesson-code-block">
      <div className="lesson-code-toolbar">
        <span>{language}</span>
        <button type="button" onClick={copyCode}>{copied ? "Скопировано" : "Копировать"}</button>
      </div>
      <pre><code>{code}</code></pre>
    </div>
  );
}

export default function LessonPage() {
  const { courseId, lessonId } = useParams();
  const navigate = useNavigate();
  const [course, setCourse] = useState(null);
  const [lessons, setLessons] = useState([]);
  const [role, setRole] = useState("user");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const canManage = role === "admin" || role === "teacher";

  const loadPage = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [lessonsResponse, profileResponse] = await Promise.all([
        fetchLessons(courseId),
        fetchProfile(),
      ]);
      setCourse(lessonsResponse.data.course);
      setLessons(lessonsResponse.data.lessons);
      setRole(profileResponse.data.user.role || "user");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Не удалось загрузить уроки. Проверьте авторизацию и подключение к серверу.",
      );
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    loadPage();
  }, [loadPage]);

  const handleDelete = async (lesson) => {
    const reason = window.prompt(`Укажите причину удаления урока «${lesson.title}». Для преподавателя запрос отправится администратору; администратор удаляет материал сразу. Студенты получат уведомление:`);
    if (reason === null) return;
    if (!reason.trim()) { setNotice("Для удаления необходимо указать причину."); return; }
    try {
      const response = await deleteLesson(courseId, lesson.id, reason.trim());
      if (role === "admin") {
        setLessons((current) => current.filter((item) => item.id !== lesson.id));
      } else {
        setLessons((current) => current.map((item) => item.id === lesson.id ? { ...item, deletionRequestStatus: "pending", deletionReason: reason.trim() } : item));
      }
      setNotice(response.data?.message || (role === "admin" ? "Урок удалён" : "Запрос отправлен администратору"));
    } catch (err) {
      setNotice(err.response?.data?.message || "Не удалось отправить запрос на удаление");
    }
  };

  const openCreate = () => navigate(`/courses/${courseId}/lessons/new`);
  const openEdit = (lesson) => navigate(`/courses/${courseId}/lessons/${lesson.id}/edit`);

  if (loading) {
    return <main className="lesson-page"><div className="lesson-state">Загружаем учебные материалы…</div></main>;
  }

  if (error) {
    return (
      <main className="lesson-page">
        <div className="lesson-state lesson-error">
          <h2>Не удалось открыть курс</h2>
          <p>{error}</p>
          <button className="lesson-button primary" onClick={loadPage}>Повторить</button>
          <Link className="lesson-back" to="/">Вернуться к курсам</Link>
        </div>
      </main>
    );
  }

  const activeLesson = lessonId ? lessons.find((item) => String(item.id) === String(lessonId)) : null;

  return (
    <main className="lesson-page">
      <div className="lesson-topline">
        <Breadcrumbs items={[
          { label: role === "admin" ? "Каталог курсов" : "Кабинет преподавателя", to: role === "admin" ? "/" : "/teacher" },
          { label: course?.title || "Курс", to: `/course/${courseId}` },
          ...(activeLesson ? [{ label: "Учебные материалы", to: `/courses/${courseId}` }, { label: activeLesson.title }] : [{ label: "Учебные материалы" }]),
        ]} />
        {canManage && !lessonId && <button className="lesson-button primary" onClick={openCreate}>+ Добавить урок</button>}
        {lessonId && <button className="lesson-button subtle" onClick={() => navigate(role === "admin" ? `/course/${courseId}` : `/courses/${courseId}`)}>← Все уроки</button>}
      </div>

      {lessonId ? (
        activeLesson ? (
          <>
            <section className="lesson-detail-heading lesson-heading-with-cover">
              {(course?.imageUrl || activeLesson.imageUrl) && <img className="lesson-heading-cover" src={mediaUrl(course?.imageUrl || activeLesson.imageUrl)} alt="" /> }
              <span className="lesson-eyebrow">УРОК {String(activeLesson.position).padStart(2, "0")}</span>
              <h1>{activeLesson.title}</h1>
              <span className="lesson-detail-status">{activeLesson.deletionRequestStatus === "pending" ? "Ожидает удаления" : activeLesson.deletionRequestStatus === "rejected" ? "Запрос отклонён" : activeLesson.reviewStatus === "pending" ? "На модерации" : activeLesson.reviewStatus === "rejected" ? "Отклонён" : activeLesson.isPublished ? "Опубликован" : "Черновик"}</span>
            </section>
            {activeLesson.moderationComment && <p className="lesson-moderation-comment">Комментарий модератора: {activeLesson.moderationComment}</p>}
            {activeLesson.deletionRequestStatus === "pending" && <p className="lesson-moderation-comment">Запрос на удаление отправлен администратору. Урок пока не удалён.</p>}
            <article className="lesson-detail-card">
              {activeLesson.imageUrl && course?.imageUrl && activeLesson.imageUrl !== course.imageUrl && <img className="lesson-detail-image" src={mediaUrl(activeLesson.imageUrl)} alt={activeLesson.title} />}
              {activeLesson.textContent && <LessonContent content={activeLesson.textContent} images={activeLesson.inlineImages || []} />}
              {activeLesson.videoUrl && <div className="lesson-video">
                {getVideoEmbedUrl(activeLesson.videoUrl) ? (
                  <iframe src={getVideoEmbedUrl(activeLesson.videoUrl)} title={`Видео: ${activeLesson.title}`} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
                ) : (
                  <video controls preload="metadata" src={mediaUrl(activeLesson.videoUrl)}>Ваш браузер не поддерживает воспроизведение видео.</video>
                )}
              </div>}
            </article>
            {canManage && <div className="lesson-detail-actions">
              <button className="lesson-button subtle" onClick={() => openEdit(activeLesson)}>Изменить урок</button>
              <button className="lesson-button danger" disabled={activeLesson.deletionRequestStatus === "pending"} onClick={() => handleDelete(activeLesson)}>Удалить урок</button>
            </div>}
          </>
        ) : (
          <div className="lesson-state"><h2>Урок не найден</h2><button className="lesson-button primary" onClick={() => navigate(`/courses/${courseId}`)}>Вернуться к программе</button></div>
        )
      ) : (
        <>
          <section className="lesson-heading">
            <span className="lesson-eyebrow">УЧЕБНАЯ ПРОГРАММА</span>
            <h1>{course?.title || "Курс"}</h1>
            <p>{lessons.length ? `${lessons.length} ${lessons.length === 1 ? "урок" : lessons.length < 5 ? "урока" : "уроков"} в программе` : "Учебные материалы пока не добавлены"}</p>
          </section>

          {notice && <div className="lesson-notice" role="status">{notice}<button onClick={() => setNotice("")} aria-label="Закрыть уведомление">×</button></div>}

          {lessons.length === 0 ? (
            <section className="lesson-empty">
              <div className="lesson-empty-icon">▤</div>
              <h2>Здесь скоро появятся уроки</h2>
              <p>{canManage ? "Добавьте первый урок: текст, изображения или видео." : "Преподаватель ещё не опубликовал учебные материалы."}</p>
              {canManage && <button className="lesson-button primary" onClick={openCreate}>Создать первый урок</button>}
            </section>
          ) : (
            <section className="lesson-list">
              {lessons.map((lesson) => (
                <article className="lesson-card lesson-card-compact" key={lesson.id}>
                  <Link className="lesson-card-main" to={`/courses/${courseId}/lessons/${lesson.id}`}>
                    <div className="lesson-card-thumbnail">
                      {lesson.imageUrl ? <img src={mediaUrl(lesson.imageUrl)} alt="" /> : <div className="lesson-card-thumbnail-placeholder">▧</div>}
                    </div>
                    <div className="lesson-number">{String(lesson.position).padStart(2, "0")}</div>
                    <div className="lesson-card-title">
                      <h2>{lesson.title}</h2>
                      <span>{lesson.deletionRequestStatus === "pending" ? "Ожидает удаления" : lesson.deletionRequestStatus === "rejected" ? "Запрос отклонён" : lesson.reviewStatus === "pending" ? "На модерации" : lesson.reviewStatus === "rejected" ? "Отклонён" : lesson.isPublished ? "Опубликован" : "Черновик"}</span>
                    </div>
                    <span className="lesson-card-open">Открыть урок →</span>
                  </Link>
                  {canManage && <div className="lesson-actions">
                    <button className="lesson-button subtle" disabled={lesson.deletionRequestStatus === "pending"} onClick={() => openEdit(lesson)}>Изменить</button>
                    <button className="lesson-button danger" disabled={lesson.deletionRequestStatus === "pending"} onClick={() => handleDelete(lesson)}>{lesson.deletionRequestStatus === "pending" ? "Запрос отправлен" : lesson.deletionRequestStatus === "rejected" ? "Повторить запрос" : "Удалить"}</button>
                  </div>}
                </article>
              ))}
            </section>
          )}
        </>
      )}
    </main>
  );
}

export function LessonEditorPage() {
  const { courseId, lessonId } = useParams();
  const navigate = useNavigate();
  const [initialData, setInitialData] = useState(null);
  const [nextPosition, setNextPosition] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const loadEditor = async () => {
      setLoading(true);
      setError("");
      try {
        const [lessonsResponse, profileResponse] = await Promise.all([
          fetchLessons(courseId),
          fetchProfile(),
        ]);
        const currentRole = profileResponse.data.user.role || "user";
        if (currentRole !== "admin" && currentRole !== "teacher") {
          throw new Error("Недостаточно прав для создания и редактирования уроков.");
        }
        const lessons = lessonsResponse.data.lessons || [];
        if (lessonId) {
          const found = lessons.find((item) => String(item.id) === String(lessonId));
          if (!found) throw new Error("Урок не найден.");
          if (active) setInitialData(found);
        } else {
          if (active) setInitialData(null);
        }
        if (active) setNextPosition(lessons.length + 1);
      } catch (err) {
        if (active) setError(err.response?.data?.message || err.message || "Не удалось загрузить редактор урока.");
      } finally {
        if (active) setLoading(false);
      }
    };
    loadEditor();
    return () => { active = false; };
  }, [courseId, lessonId]);

  const handleSave = async (formData) => {
    if (lessonId) {
      await updateLesson(courseId, lessonId, formData);
    } else {
      await createLesson(courseId, formData);
    }
    navigate(`/courses/${courseId}`);
  };

  const goBack = () => navigate(`/courses/${courseId}`);

  if (loading) {
    return <main className="lesson-editor-page"><div className="lesson-editor-state">Загружаем редактор урока…</div></main>;
  }
  if (error) {
    return (
      <main className="lesson-editor-page">
        <div className="lesson-editor-state lesson-editor-error">
          <h1>Не удалось открыть редактор</h1>
          <p>{error}</p>
          <button type="button" className="lesson-button primary" onClick={goBack}>Вернуться к курсу</button>
        </div>
      </main>
    );
  }

  return (
    <LessonForm
      initialData={initialData}
      nextPosition={nextPosition}
      onClose={goBack}
      onSave={handleSave}
    />
  );
}

function LessonForm({ initialData, nextPosition, onClose, onSave }) {
  const [title, setTitle] = useState(initialData?.title || "");
  const [textContent, setTextContent] = useState(initialData?.textContent || "");
  const [videoUrl, setVideoUrl] = useState(initialData?.videoUrl?.startsWith("/uploads/") ? "" : (initialData?.videoUrl || ""));
  const [position, setPosition] = useState(initialData?.position || nextPosition);
  const [image, setImage] = useState(null);
  const [video, setVideo] = useState(null);
  const [inlineImages, setInlineImages] = useState(initialData?.inlineImages || []);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const textAreaRef = useRef(null);
  const inlineImageInputRef = useRef(null);

  useEffect(() => {
    const textarea = textAreaRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    textarea.style.height = `${textarea.scrollHeight}px`;
  }, [textContent]);

  const previewImages = useMemo(
    () => inlineImages.map((item) => {
      if (item instanceof File) return { url: URL.createObjectURL(item), temporary: true };
      return item;
    }),
    [inlineImages],
  );

  useEffect(() => () => {
    previewImages.forEach((item) => {
      if (item.temporary) URL.revokeObjectURL(item.url);
    });
  }, [previewImages]);

  const selectionRef = useRef({ start: 0, end: 0 });

  const rememberSelection = () => {
    const textarea = textAreaRef.current;
    if (!textarea) return;
    selectionRef.current = { start: textarea.selectionStart, end: textarea.selectionEnd };
  };

  const replaceSelectedText = (transform, placeholder = "Текст") => {
    const textarea = textAreaRef.current;
    const start = textarea ? textarea.selectionStart : selectionRef.current.start;
    const end = textarea ? textarea.selectionEnd : selectionRef.current.end;
    const selected = textContent.slice(start, end);
    const replacementText = transform(selected || placeholder, Boolean(selected));
    const next = textContent.slice(0, start) + replacementText + textContent.slice(end);
    setTextContent(next);
    const cursor = start + replacementText.length;
    selectionRef.current = { start: cursor, end: cursor };
    requestAnimationFrame(() => {
      textarea?.focus();
      textarea?.setSelectionRange(cursor, cursor);
    });
  };

  const wrapSelection = (before, after, placeholder) => {
    replaceSelectedText((selected, hasSelection) =>
      hasSelection ? `${before}${selected}${after}` : `${before}${placeholder}${after}`,
      placeholder,
    );
  };

  const prefixLines = (prefix, placeholder) => {
    replaceSelectedText((selected, hasSelection) => {
      const source = hasSelection ? selected : placeholder;
      const formatted = source.split("\n").map((line) => line.startsWith(prefix) ? line : `${prefix}${line}`).join("\n");
      return hasSelection ? `\n${formatted.trim()}\n` : formatted;
    }, placeholder);
  };

  const removeFormatting = () => {
    const textarea = textAreaRef.current;
    if (textarea && textarea.selectionStart === textarea.selectionEnd) {
      const cursor = textarea.selectionStart;
      const lineStart = textContent.lastIndexOf("\n", Math.max(0, cursor - 1)) + 1;
      const lineEndIndex = textContent.indexOf("\n", cursor);
      const lineEnd = lineEndIndex === -1 ? textContent.length : lineEndIndex;
      textarea.setSelectionRange(lineStart, lineEnd);
    }
    replaceSelectedText((selected) =>
      selected
        .split("\n")
        .filter((line) => !/^\s*```[\w+-]*\s*$/.test(line))
        .map((line) => line
          .replace(/^\s{0,3}#{1,3}\s+/, "")
          .replace(/^\s*>\s?/, "")
          .replace(/^\s*[-*]\s+/, "")
          .replace(/^\s*\d+[.)]\s+/, "")
          .replace(/^\s*Определение:\s*/i, "")
          .replace(/\*\*(.*?)\*\*/g, "$1")
          .replace(/\*(.*?)\*/g, "$1")
          .replace(/`([^`]+)`/g, "$1"))
        .join("\n"),
      "Обычный текст",
    );
  };

  const addInlineImage = (file) => {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
      setFormError("Поддерживаются изображения JPG, PNG, WEBP и GIF.");
      return;
    }
    if (inlineImages.length >= 10) {
      setFormError("Можно добавить не более 10 изображений в текст урока.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setFormError("Размер одного изображения не должен превышать 10 МБ");
      return;
    }
    const imageIndex = inlineImages.length;
    setInlineImages((current) => [...current, file]);
    const textarea = textAreaRef.current;
    const start = textarea ? textarea.selectionStart : selectionRef.current.start;
    const end = textarea ? textarea.selectionEnd : selectionRef.current.end;
    const marker = `\n\n{{image:${imageIndex}}}\n\n`;
    const next = textContent.slice(0, start) + marker + textContent.slice(end);
    setTextContent(next);
    const cursor = start + marker.length;
    selectionRef.current = { start: cursor, end: cursor };
    requestAnimationFrame(() => {
      textarea?.focus();
      textarea?.setSelectionRange(cursor, cursor);
    });
    setFormError("");
  };

  const submit = async (event) => {
    event.preventDefault();
    setFormError("");
    if (!title.trim()) {
      setFormError("Введите название урока");
      return;
    }
    if (image && (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(image.type) || image.size > 10 * 1024 * 1024)) {
      setFormError("Главное изображение должно быть JPG, PNG, WEBP или GIF размером не более 10 МБ.");
      return;
    }
    if (video && (!["video/mp4", "video/webm", "video/ogg"].includes(video.type) || video.size > 100 * 1024 * 1024)) {
      setFormError("Видео должно быть MP4, WEBM или OGG размером не более 100 МБ.");
      return;
    }
    if (!textContent.trim() && !image && !video && !videoUrl.trim() && !initialData?.imageUrl && !initialData?.videoUrl && inlineImages.length === 0) {
      setFormError("Добавьте текст, изображение или видео");
      return;
    }

    const data = new FormData();
    data.append("title", title.trim());
    data.append("textContent", textContent);
    data.append("videoUrl", videoUrl.trim());
    data.append("position", String(position));
    if (image) data.append("image", image);
    if (video) data.append("video", video);
    inlineImages.forEach((item) => {
      if (item instanceof File) data.append("inlineImages", item);
    });

    setSaving(true);
    try {
      await onSave(data);
    } catch (err) {
      setFormError(err.response?.data?.message || err.message || "Не удалось сохранить урок");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="lesson-editor-page">
      <div className="lesson-editor-container">
        <div className="lesson-editor-page-top">
          <button type="button" className="lesson-back-button" onClick={onClose}>Вернуться к курсу</button>
          <span className="lesson-eyebrow">{initialData ? "РЕДАКТИРОВАНИЕ" : "СОЗДАНИЕ МАТЕРИАЛА"}</span>
        </div>
        <section className="lesson-editor-shell">
          <div className="lesson-editor-title">
            <div>
              <h1>{initialData ? "Редактирование урока" : "Создание нового урока"}</h1>
              <p>Подготовьте содержание, добавьте иллюстрации и видео, проверьте предварительный просмотр.</p>
            </div>
          </div>
          <form onSubmit={submit} className="lesson-editor-form">
            <label>
              Название урока
              <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={200} required placeholder="Например, Введение в тему" />
            </label>

            <div className="lesson-editor-field">
              <label htmlFor="lesson-content">Содержание урока</label>
              <div className="lesson-editor-toolbar" aria-label="Форматирование выделенного текста">
                <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => prefixLines("## ", "Заголовок раздела")}>H2 Заголовок</button>
                <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => prefixLines("### ", "Подзаголовок")}>H3 Подзаголовок</button>
                <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => wrapSelection("**", "**", "важный текст")}>Жирный</button>
                <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => prefixLines("- ", "Пункт списка")}>• Список</button>
                <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => prefixLines("1. ", "Первый шаг")}>1. Нумерация</button>
                <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => prefixLines("> Определение: ", "Объяснение термина")}>Определение</button>
                <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => wrapSelection("\n```\n", "\n```\n", "Вставьте фрагмент кода")}>Код</button>
                <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={removeFormatting}>Обычный текст</button>
                <button type="button" onMouseDown={(event) => { rememberSelection(); event.preventDefault(); }} onClick={() => inlineImageInputRef.current?.click()}>+ Изображение в тексте</button>
              </div>
              <textarea
                id="lesson-content"
                ref={textAreaRef}
                value={textContent}
                onChange={(event) => { setTextContent(event.target.value); rememberSelection(); }}
                onSelect={rememberSelection}
                onKeyUp={rememberSelection}
                onClick={rememberSelection}
                rows={18}
                placeholder={"Напишите материал урока…\n\nВыделите фрагмент текста и примените к нему форматирование."}
              />
              <input
                ref={inlineImageInputRef}
                className="lesson-hidden-file"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={(event) => {
                  addInlineImage(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
              <div className="lesson-editor-help">
                <span>Форматирование применяется к выделенному фрагменту</span>
                <span>Без выделения кнопка добавит пример в конец текста</span>
              </div>
              {inlineImages.length > 0 && <div className="lesson-inline-image-count">Изображений внутри текста: {inlineImages.length}</div>}
              <div className="lesson-editor-preview">
                <div className="lesson-preview-heading">Предварительный просмотр</div>
                {textContent.trim() ? (
                  <LessonContent content={textContent} images={previewImages} />
                ) : <p className="lesson-preview-empty">Здесь появится отформатированный материал</p>}
              </div>
            </div>

            <div className="lesson-editor-section">
              <h2>Параметры урока</h2>
              <div className="lesson-form-grid">
                <label>
                  Порядковый номер
                  <input type="number" min="1" value={position} onChange={(event) => setPosition(event.target.value)} required />
                </label>
                <p className="lesson-moderation-hint">После сохранения урок будет отправлен администратору на проверку. Студентам он станет доступен после публикации.</p>
              </div>
            </div>

            <div className="lesson-editor-section">
              <h2>Изображение и видео</h2>
              <label>
                Главное изображение урока (необязательно)
                <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(event) => setImage(event.target.files?.[0] || null)} />
                {initialData?.imageUrl && <small>Текущее главное изображение сохранится, если не выбрать новое.</small>}
              </label>
              <label>
                Ссылка на видео
                <input type="url" value={videoUrl} onChange={(event) => setVideoUrl(event.target.value)} placeholder="https://youtube.com/watch?v=…" />
                {initialData?.videoUrl && <small>Чтобы заменить загруженное видео, выберите новый файл ниже.</small>}
              </label>
              <label>
                Или загрузите видеофайл (до 100 МБ)
                <input type="file" accept="video/mp4,video/webm,video/ogg" onChange={(event) => setVideo(event.target.files?.[0] || null)} />
              </label>
            </div>
            {formError && <p className="lesson-form-error">{formError}</p>}
            <div className="lesson-editor-page-footer">
              <button type="button" className="lesson-button subtle" onClick={onClose}>Отмена</button>
              <button type="submit" className="lesson-button primary" disabled={saving}>{saving ? "Сохранение…" : initialData ? "Сохранить изменения" : "Создать урок"}</button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}
