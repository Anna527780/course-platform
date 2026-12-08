import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  createLesson,
  deleteLesson,
  fetchLessons,
  fetchProfile,
  updateLesson,
} from "./api";
import "./LessonPage.css";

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

export default function LessonPage() {
  const { courseId } = useParams();
  const [course, setCourse] = useState(null);
  const [lessons, setLessons] = useState([]);
  const [role, setRole] = useState("user");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editingLesson, setEditingLesson] = useState(null);
  const [showForm, setShowForm] = useState(false);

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

  const handleSave = async (formData) => {
    try {
      if (editingLesson) {
        await updateLesson(courseId, editingLesson.id, formData);
        setNotice("Изменения урока сохранены");
      } else {
        await createLesson(courseId, formData);
        setNotice("Урок успешно добавлен");
      }
      setShowForm(false);
      setEditingLesson(null);
      await loadPage();
    } catch (err) {
      setNotice(err.response?.data?.message || "Не удалось сохранить урок");
    }
  };

  const handleDelete = async (lesson) => {
    if (!window.confirm(`Удалить урок «${lesson.title}»? Это действие нельзя отменить.`)) {
      return;
    }
    try {
      await deleteLesson(courseId, lesson.id);
      setLessons((current) => current.filter((item) => item.id !== lesson.id));
      setNotice("Урок удалён");
    } catch (err) {
      setNotice(err.response?.data?.message || "Не удалось удалить урок");
    }
  };

  const openCreate = () => {
    setEditingLesson(null);
    setShowForm(true);
  };

  const openEdit = (lesson) => {
    setEditingLesson(lesson);
    setShowForm(true);
  };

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

  return (
    <main className="lesson-page">
      <div className="lesson-topline">
        <Link className="lesson-back" to="/">← Все курсы</Link>
        {canManage && (
          <button className="lesson-button primary" onClick={openCreate}>
            + Добавить урок
          </button>
        )}
      </div>

      <section className="lesson-heading">
        <span className="lesson-eyebrow">УЧЕБНАЯ ПРОГРАММА</span>
        <h1>{course?.title || "Курс"}</h1>
        <p>
          {lessons.length
            ? `${lessons.length} ${lessons.length === 1 ? "урок" : lessons.length < 5 ? "урока" : "уроков"} в программе`
            : "Учебные материалы пока не добавлены"}
        </p>
      </section>

      {notice && (
        <div className="lesson-notice" role="status">
          {notice}
          <button onClick={() => setNotice("")} aria-label="Закрыть уведомление">×</button>
        </div>
      )}

      {lessons.length === 0 ? (
        <section className="lesson-empty">
          <div className="lesson-empty-icon">▤</div>
          <h2>Здесь скоро появятся уроки</h2>
          <p>
            {canManage
              ? "Добавьте первый урок: текст, изображение или видео."
              : "Преподаватель ещё не опубликовал учебные материалы."}
          </p>
          {canManage && (
            <button className="lesson-button primary" onClick={openCreate}>Создать первый урок</button>
          )}
        </section>
      ) : (
        <section className="lesson-list">
          {lessons.map((lesson) => {
            const embedUrl = getVideoEmbedUrl(lesson.videoUrl);
            const isLocalVideo = lesson.videoUrl?.startsWith("/uploads/");
            return (
              <article className="lesson-card" key={lesson.id}>
                <div className="lesson-card-header">
                  <div className="lesson-number">{String(lesson.position).padStart(2, "0")}</div>
                  <div className="lesson-card-title">
                    <h2>{lesson.title}</h2>
                    <span>{lesson.isPublished ? "Опубликован" : "Черновик"}</span>
                  </div>
                  {canManage && (
                    <div className="lesson-actions">
                      <button className="lesson-button subtle" onClick={() => openEdit(lesson)}>Изменить</button>
                      <button className="lesson-button danger" onClick={() => handleDelete(lesson)}>Удалить</button>
                    </div>
                  )}
                </div>

                {lesson.textContent && (
                  <div className="lesson-text">{lesson.textContent}</div>
                )}

                {lesson.imageUrl && (
                  <img className="lesson-image" src={mediaUrl(lesson.imageUrl)} alt={lesson.title} />
                )}

                {lesson.videoUrl && (
                  <div className="lesson-video">
                    {embedUrl ? (
                      <iframe
                        src={embedUrl}
                        title={`Видео: ${lesson.title}`}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    ) : (
                      <video controls preload="metadata" src={mediaUrl(lesson.videoUrl)}>
                        Ваш браузер не поддерживает воспроизведение видео.
                      </video>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}

      {showForm && (
        <LessonForm
          initialData={editingLesson}
          nextPosition={lessons.length + 1}
          onClose={() => { setShowForm(false); setEditingLesson(null); }}
          onSave={handleSave}
        />
      )}
    </main>
  );
}

function LessonForm({ initialData, nextPosition, onClose, onSave }) {
  const [title, setTitle] = useState(initialData?.title || "");
  const [textContent, setTextContent] = useState(initialData?.textContent || "");
  const [videoUrl, setVideoUrl] = useState(
    initialData?.videoUrl?.startsWith("/uploads/") ? "" : (initialData?.videoUrl || ""),
  );
  const [position, setPosition] = useState(initialData?.position || nextPosition);
  const [isPublished, setIsPublished] = useState(initialData?.isPublished ?? false);
  const [image, setImage] = useState(null);
  const [video, setVideo] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setFormError("");
    if (!title.trim()) {
      setFormError("Введите название урока");
      return;
    }
    if (!textContent.trim() && !image && !video && !videoUrl.trim() && !initialData?.imageUrl && !initialData?.videoUrl) {
      setFormError("Добавьте текст, изображение или видео");
      return;
    }

    const data = new FormData();
    data.append("title", title.trim());
    data.append("textContent", textContent);
    data.append("videoUrl", videoUrl.trim());
    data.append("position", String(position));
    data.append("isPublished", String(isPublished));
    if (image) data.append("image", image);
    if (video) data.append("video", video);

    setSaving(true);
    try {
      await onSave(data);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="lesson-modal-backdrop" onMouseDown={onClose}>
      <section className="lesson-modal" onMouseDown={(event) => event.stopPropagation()}>
        <button className="lesson-modal-close" type="button" onClick={onClose}>×</button>
        <span className="lesson-eyebrow">{initialData ? "РЕДАКТИРОВАНИЕ" : "НОВЫЙ МАТЕРИАЛ"}</span>
        <h2>{initialData ? "Изменить урок" : "Создать урок"}</h2>
        <form onSubmit={submit}>
          <label>
            Название урока
            <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={200} required placeholder="Например, Введение в тему" />
          </label>
          <label>
            Текст урока
            <textarea value={textContent} onChange={(event) => setTextContent(event.target.value)} rows={6} placeholder="Добавьте объяснение, инструкции и учебный материал…" />
          </label>
          <div className="lesson-form-grid">
            <label>
              Порядковый номер
              <input type="number" min="1" value={position} onChange={(event) => setPosition(event.target.value)} required />
            </label>
            <label className="lesson-checkbox">
              <input type="checkbox" checked={isPublished} onChange={(event) => setIsPublished(event.target.checked)} />
              Опубликовать урок
            </label>
          </div>
          <label>
            Изображение
            <input type="file" accept="image/*" onChange={(event) => setImage(event.target.files?.[0] || null)} />
            {initialData?.imageUrl && <small>Текущее изображение сохранится, если не выбрать новое.</small>}
          </label>
          <label>
            Ссылка на видео
            <input type="url" value={videoUrl} onChange={(event) => setVideoUrl(event.target.value)} placeholder="https://youtube.com/watch?v=…" />
            {initialData?.videoUrl && <small>Чтобы заменить загруженное видео, выберите новый файл ниже.</small>}
          </label>
          <label>
            Или загрузите видеофайл (до 100 МБ)
            <input type="file" accept="video/*" onChange={(event) => setVideo(event.target.files?.[0] || null)} />
          </label>
          {formError && <p className="lesson-form-error">{formError}</p>}
          <div className="lesson-modal-footer">
            <button type="button" className="lesson-button subtle" onClick={onClose}>Отмена</button>
            <button type="submit" className="lesson-button primary" disabled={saving}>
              {saving ? "Сохранение…" : initialData ? "Сохранить изменения" : "Создать урок"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
