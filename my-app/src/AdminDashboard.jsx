import { useEffect, useMemo, useState } from "react";
import api from "./api";
import Breadcrumbs from "./Breadcrumbs";
import "./AdminDashboard.css";

const tabs = [
  { id: "courses", label: "Курсы" },
  { id: "lessons", label: "Уроки" },
  { id: "tests", label: "Тесты" },
];

export default function AdminDashboard() {
  const [data, setData] = useState({ courses: [], lessons: [], tests: [] });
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
    () => data.courses.length + data.lessons.length + data.tests.length,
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
    } else if (!window.confirm("Одобрить материал и опубликовать его для студентов?")) {
      return;
    }

    const key = type + "-" + item.id;
    setBusyKey(key);
    setError("");
    setNotice("");
    try {
      await api.patch("/admin/moderation/" + type + "/" + item.id, { decision, comment });
      setNotice(decision === "approve" ? "Материал одобрен и опубликован." : "Материал отклонён. Преподаватель увидит причину.");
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
    if (type === "lessons") return "Курс: " + (item.course?.title || "—") + (item.textContent ? " · " + item.textContent.slice(0, 180) : "");
    return "Курс: " + (item.course?.title || "—") + (item.description ? " · " + item.description : "");
  };

  const getAuthor = (item, type) => {
    const creator = type === "courses" ? item.creator : item.course?.creator;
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
            <p>Проверяйте курсы, уроки и тесты перед публикацией.</p>
          </div>
          <div className="admin-pending-count"><strong>{total}</strong><span>ожидают проверки</span></div>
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
                        <span className="admin-review-type">{tabs.find(tab => tab.id === activeTab)?.label.slice(0, -1) || "Материал"}</span>
                        <h2>{getTitle(activeTab, item)}</h2>
                      </div>
                      <span className="admin-pending-badge">На модерации</span>
                    </div>
                    <p className="admin-review-description">{getDescription(activeTab, item)}</p>
                    <div className="admin-review-meta">
                      <span>Автор: <strong>{getAuthor(item, activeTab)}</strong></span>
                      <span>Отправлено: {new Date(item.updatedAt || item.createdAt).toLocaleDateString("ru-RU")}</span>
                    </div>
                    {activeTab === "courses" && item.imageUrl && (
                      <div className="admin-material-details"><button type="button" className="admin-preview-link" onClick={() => setPreviewImage("http://localhost:3000" + item.imageUrl)}>Посмотреть обложку курса</button></div>
                    )}
                    {activeTab === "lessons" && (
                      <details className="admin-content-preview">
                        <summary>Просмотреть содержание урока</summary>
                        <div>{item.textContent || "Текст не добавлен"}</div>
                      </details>
                    )}
                    {activeTab === "lessons" && (
                      <div className="admin-material-details">
                        {item.imageUrl && <button type="button" className="admin-preview-link" onClick={() => setPreviewImage("http://localhost:3000" + item.imageUrl)}>Главное изображение</button>}
                        {item.videoUrl && <a href={item.videoUrl.startsWith("/uploads/") ? "http://localhost:3000" + item.videoUrl : item.videoUrl} target="_blank" rel="noreferrer">Видео или ссылка</a>}
                        {(item.inlineImages || []).length > 0 && <span>Изображений в тексте: {item.inlineImages.length}</span>}
                      </div>
                    )}
                    {activeTab === "tests" && <div className="admin-material-details"><span>{item.passingScore}% для прохождения</span><span>{item.lessonId ? "Тест к уроку" : "Итоговый тест"}</span><span>{item.questions?.length || 0} вопросов</span></div>}
                    {activeTab === "tests" && (item.questions || []).length > 0 && (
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
                      <button type="button" className="admin-approve" disabled={busyKey === key} onClick={() => review(activeTab, item, "approve")}>Одобрить и опубликовать</button>
                      <button type="button" className="admin-reject" disabled={busyKey === key} onClick={() => review(activeTab, item, "reject")}>Отклонить</button>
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
