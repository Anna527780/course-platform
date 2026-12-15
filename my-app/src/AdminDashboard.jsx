import { useEffect, useMemo, useState } from "react";
import api from "./api";
import { Link } from "react-router-dom";
import Breadcrumbs from "./Breadcrumbs";
import "./AdminDashboard.css";
import { LessonContent } from "./LessonPage";
import "./LessonPage.css";

const API_ORIGIN = (import.meta.env.VITE_API_URL || "https://course-platform-backend-k3j8.onrender.com/api").replace(/\/api\/?$/, "");
const mediaUrl = (value) => value && value.startsWith("/uploads/") ? API_ORIGIN + value : value;
const videoEmbedUrl = (url) => {
  if (!url || url.startsWith("/uploads/")) return null;
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes("youtu.be")) return `https://www.youtube-nocookie.com/embed/${parsed.pathname.slice(1)}`;
    if (parsed.hostname.includes("youtube.com")) { const id = parsed.searchParams.get("v"); return id ? `https://www.youtube-nocookie.com/embed/${id}` : null; }
    if (parsed.hostname.includes("vimeo.com")) return `https://player.vimeo.com/video/${parsed.pathname.split("/").filter(Boolean).pop()}`;
  } catch { return null; }
  return null;
};

const tabs = [
  { id: "courses", label: "Курсы" },
  { id: "lessons", label: "Уроки" },
  { id: "tests", label: "Тесты" },
  { id: "deletions", label: "Удаление курсов" },
  { id: "lesson-deletions", label: "Удаление уроков" },
  { id: "test-deletions", label: "Удаление тестов" },
];

export default function AdminDashboard() {
  const [data, setData] = useState({ courses: [], lessons: [], tests: [], deletions: [], "lesson-deletions": [], "test-deletions": [] });
  const [activeTab, setActiveTab] = useState("courses");
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [previewImage, setPreviewImage] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/admin/moderation");
      setData({
        courses: response.data.courses || [],
        lessons: response.data.lessons || [],
        tests: response.data.tests || [],
        deletions: response.data.deletions || [],
        "lesson-deletions": response.data.lessonDeletions || [],
        "test-deletions": response.data.testDeletions || [],
      });
    } catch (err) {
      setError(err.response?.data?.message || "Не удалось загрузить материалы на проверку");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (!previewImage) return;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setPreviewImage("");
    };
    window.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [previewImage]);

  const total = useMemo(
    () => data.courses.length + data.lessons.length + data.tests.length + data.deletions.length + data["lesson-deletions"].length + data["test-deletions"].length,
    [data],
  );

  const review = async (type, item, decision) => {
    let comment = "";
    if (decision === "reject") {
      comment = window.prompt("Укажите причину отклонения. Она будет доступна преподавателю:");
      if (comment === null) return;
      if (!comment.trim()) {
        setError("Для отклонения необходимо указать причину.");
        return;
      }
    } else if (["deletions", "lesson-deletions", "test-deletions"].includes(type) && !window.confirm("Подтвердить удаление материала? История обучения и результаты студентов сохранятся.")) {
      return;
    }

    const key = type + "-" + item.id;
    setBusyKey(key);
    setError("");
    setNotice("");
    try {
      await api.patch("/admin/moderation/" + type + "/" + item.id, { decision, comment });
      setNotice(decision === "approve" ? (["deletions", "lesson-deletions", "test-deletions"].includes(type) ? "Материал удалён. Студенты и преподаватель уведомлены." : "Материал одобрен и опубликован.") : "Запрос отклонён. Преподаватель увидит причину.");
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Не удалось сохранить решение.");
    } finally {
      setBusyKey("");
    }
  };

  const items = data[activeTab] || [];

  const getTitle = (type, item) => {
    if (type === "courses") return item.title;
    return item.title;
  };

  const getDescription = (type, item) => {
    if (type === "courses") return item.description || "Описание не добавлено";
    if (["deletions", "lesson-deletions", "test-deletions"].includes(type)) return `Курс: ${item.course?.title || item.title}. Причина удаления от преподавателя: ${item.deletionReason || "Не указана"}. После подтверждения материал исчезнет из обучения, история результатов сохранится.`;
    if (type === "lessons") return "Курс: " + (item.course?.title || "—") + (item.textContent ? " · " + item.textContent.slice(0, 180) : "");
    return "Курс: " + (item.course?.title || "—") + (item.description ? " · " + item.description : "");
  };

  const getAuthor = (item, type) => {
    const creator = type === "courses" || type === "deletions" ? item.creator : item.course?.creator;
    return creator?.nickname || creator?.email || "Автор не указан";
  };

  return (
    <main className="admin-page">
      <div className="admin-container">
        <Breadcrumbs items={[{ label: "Администрирование" }]} />
        <div className="admin-heading">
          <div>
            <span className="admin-eyebrow">УПРАВЛЕНИЕ ПЛАТФОРМОЙ</span>
            <h1>Модерация материалов</h1>
            <p>Проверяйте публикации и запросы преподавателей.</p>
          </div>
          <div className="admin-pending-count"><strong>{total}</strong><span>ожидают проверки</span><div style={{display:"flex",gap:8,marginTop:12,flexWrap:"wrap"}}><Link className="admin-preview-link" to="/admin/users" state={{ returnTo: "/admin" }}>Пользователи</Link><Link className="admin-preview-link" to="/admin/support" state={{ returnTo: "/admin" }}>Техподдержка</Link><Link className="admin-preview-link" to="/admin/certificates">Сертификаты</Link></div></div>
        </div>

        <div className="admin-tabs" role="tablist" aria-label="Тип материалов">
          {tabs.map(tab => (
            <button key={tab.id} type="button" role="tab" aria-selected={activeTab === tab.id}
              className={activeTab === tab.id ? "active" : ""}
              onClick={() => setActiveTab(tab.id)}>
              {tab.label}<span>{data[tab.id].length}</span>
            </button>
          ))}
        </div>

        {error && <div className="admin-alert">{error}</div>}
        {notice && <div className="admin-notice">{notice}</div>}

        {loading ? <div className="admin-empty">Загружаем очередь модерации…</div> :
          items.length === 0 ? (
            <div className="admin-empty">
              <h2>Нет материалов на проверку</h2>
              <p>Когда преподаватели отправят новые материалы, они появятся здесь.</p>
            </div>
          ) : (
            <div className="admin-review-list">
              {items.map(item => {
                const key = activeTab + "-" + item.id;
                return (
                  <article className="admin-review-card" key={key}>
                    <div className="admin-review-top">
                      <div>
                        <span className="admin-review-type">{activeTab.includes("deletions") ? "Запрос на удаление" : tabs.find(tab => tab.id === activeTab)?.label.slice(0, -1) || "Материал"}</span>
                        <h2>{getTitle(activeTab, item)}</h2>
                      </div>
                      <span className="admin-pending-badge">{activeTab.includes("deletions") ? "Ожидает решения" : "На модерации"}</span>
                    </div>
                    <p className="admin-review-description">{getDescription(activeTab, item)}</p>
                    <div className="admin-review-meta">
                      <span>Автор: <strong>{getAuthor(item, activeTab)}</strong></span>
                      <span>Отправлено: {new Date(item.updatedAt || item.createdAt).toLocaleDateString("ru-RU")}</span>
                    </div>
                    {(activeTab === "courses" || activeTab === "deletions") && item.imageUrl && (
                      <div className="admin-material-details"><button type="button" className="admin-preview-link" onClick={() => setPreviewImage(mediaUrl(item.imageUrl))}>Посмотреть обложку курса</button></div>
                    )}
                    {["lessons", "lesson-deletions"].includes(activeTab) && (
                      <section className="admin-lesson-preview">
                        {item.imageUrl && <img className="admin-lesson-cover" src={mediaUrl(item.imageUrl)} alt={item.title || "Главное изображение урока"} />}
                        {item.textContent
                          ? <LessonContent content={item.textContent} images={item.inlineImages || []} />
                          : <p className="admin-lesson-no-content">Текст урока не добавлен.</p>}
                        {item.videoUrl && (
                          <div className="admin-lesson-video">
                            {item.videoUrl.startsWith("/uploads/")
                              ? <video controls src={mediaUrl(item.videoUrl)} />
                              : videoEmbedUrl(item.videoUrl)
                                ? <iframe src={videoEmbedUrl(item.videoUrl)} title={"Видео к уроку: " + item.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen />
                                : <a href={item.videoUrl} target="_blank" rel="noreferrer">Открыть видеоурок</a>}
                          </div>
                        )}
                      </section>
                    )}
                    {["tests", "test-deletions"].includes(activeTab) && <div className="admin-material-details"><span>{item.passingScore}% для прохождения</span><span>{item.lessonId ? "Тест к уроку" : "Итоговый тест"}</span><span>{item.questions?.length || 0} вопросов</span></div>}
                    {["tests", "test-deletions"].includes(activeTab) && (item.questions || []).length > 0 && (
                      <details className="admin-content-preview">
                        <summary>Проверить вопросы и правильные ответы</summary>
                        <ol>{item.questions.map((question, index) => (
                          <li key={question.id}>
                            <strong>{question.text}</strong>
                            <ul>{(question.options || []).map(option => <li key={option.id} className={option.isCorrect ? "correct" : ""}>{option.text}{option.isCorrect ? " — правильный ответ" : ""}</li>)}</ul>
                          </li>
                        ))}</ol>
                      </details>
                    )}
                    <div className="admin-review-actions">
                      <button type="button" className="admin-approve" disabled={busyKey === key} onClick={() => review(activeTab, item, "approve")}>{activeTab.includes("deletions") ? "Подтвердить удаление" : "Одобрить и опубликовать"}</button>
                      <button type="button" className="admin-reject" disabled={busyKey === key} onClick={() => review(activeTab, item, "reject")}>{activeTab.includes("deletions") ? "Отклонить запрос" : "Отклонить"}</button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
      </div>

      {previewImage && (
        <div className="admin-image-preview" role="dialog" aria-modal="true" aria-label="Просмотр изображения" onClick={() => setPreviewImage("")}>
          <button type="button" className="admin-image-preview-close" aria-label="Закрыть просмотр" onClick={() => setPreviewImage("")}>×</button>
          <img src={previewImage} alt="Обложка курса" onClick={(event) => event.stopPropagation()} />
        </div>
      )}
    </main>
  );
}
