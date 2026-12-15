import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { fetchCourses, addCourse, fetchProfile } from "./api";
import "./CourseList.css";
import { mediaSource } from "./Avatar";

const ALL_CATEGORIES = [
  "Все направления",
  "Программирование",
  "Аналитика",
  "Дизайн",
  "Игры",
  "Маркетинг",
  "Управление",
  "Детям",
];

export default function CourseList() {
  const navigate = useNavigate();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("Все направления");
  const [isCategoryOpen, setIsCategoryOpen] = useState(false);
  const categoryDropdownRef = useRef(null);

  const [isModalOpen, setIsModalOpen] = useState(false);

  const [notification, setNotification] = useState(null);

  const [canCreate, setCanCreate] = useState(false);

  const showNotify = (msg, type = "error") => {
    setNotification({ msg, type });
    setTimeout(() => setNotification(null), 3000);
  };

  const loadCourses = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetchCourses();
      setCourses(response.data);
    } catch (err) {
      setError(err.response?.data?.message || "Не удалось загрузить курсы");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCourses();

    fetchProfile()
      .then((response) => setCanCreate(["teacher", "admin"].includes(response.data.user.role)))
      .catch(() => setCanCreate(false));
  }, []);

  useEffect(() => {
    const closeCategoryMenu = (event) => {
      if (categoryDropdownRef.current && !categoryDropdownRef.current.contains(event.target)) {
        setIsCategoryOpen(false);
      }
    };
    const handleCategoryKey = (event) => {
      if (event.key === "Escape") setIsCategoryOpen(false);
    };
    document.addEventListener("pointerdown", closeCategoryMenu);
    document.addEventListener("keydown", handleCategoryKey);
    return () => {
      document.removeEventListener("pointerdown", closeCategoryMenu);
      document.removeEventListener("keydown", handleCategoryKey);
    };
  }, []);

  useEffect(() => {
    document.title = `Курсы (${courses.length}) — Платформа`;
  }, [courses.length]);


  const handleSave = async (formData) => {
    try {
      await addCourse(formData);
      setIsModalOpen(false);
      showNotify("Курс отправлен на модерацию. После проверки он появится в каталоге.", "success");
      await loadCourses();
    } catch (err) {
      showNotify(err.response?.data?.message || "Ошибка при добавлении курса");
    }
  };

  const openAddModal = () => setIsModalOpen(true);

  const filteredCourses = courses.filter((course) => {
    const matchesSearch = course.title
      .toLowerCase()
      .includes(searchQuery.toLowerCase());
    const matchesCategory =
      activeCategory === "Все направления" ||
      course.category === activeCategory;
    return matchesSearch && matchesCategory;
  });

  const totalCourses = courses.length;
  const freeCourses = courses.filter((c) => !c.price || c.price === 0).length;
  const paidCourses = totalCourses - freeCourses;

  if (loading) {
    return (
      <div
        className="main-wrapper"
        style={{ textAlign: "center", padding: "100px" }}
      >
        <h2>Загрузка данных...</h2>
      </div>
    );
  }

  if (error) {
    return (
      <div
        className="main-wrapper"
        style={{ textAlign: "center", padding: "100px" }}
      >
        <h2 style={{ color: "red" }}>Ошибка</h2>
        <p>{error}</p>
        <button
          className="btn-primary"
          onClick={loadCourses}
          style={{ marginTop: "20px" }}
        >
          Повторить
        </button>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", width: "100%", minHeight: "100vh" }}>
      <div
        className="main-wrapper"
        style={{
          flex: 1,
          transition: "all 0.3s ease",
          paddingRight: "0",
        }}
      >
        {notification && (
          <div
            style={{
              position: "fixed",
              top: "20px",
              right: "20px",
              padding: "15px",
              borderRadius: "8px",
              color: "white",
              zIndex: 9999,
              backgroundColor:
                notification.type === "error" ? "#e53935" : "#43a047",
              boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
            }}
          >
            {notification.msg}
          </div>
        )}

        <div className="page-container">
          <div className="categories-row">
            <div className="category-desktop-options" aria-label="Направления обучения">
              {ALL_CATEGORIES.map((cat) => (
                <button
                  type="button"
                  key={cat}
                  className={`category-pill ${activeCategory === cat ? "active" : ""}`}
                  aria-pressed={activeCategory === cat}
                  onClick={() => setActiveCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="category-mobile-dropdown">
              <span className="category-filter-label" id="course-category-label">
                Направление обучения
              </span>
              <div className="category-select-wrap" ref={categoryDropdownRef}>
                <button
                  type="button"
                  className={`category-select-trigger ${isCategoryOpen ? "is-open" : ""}`}
                  aria-labelledby="course-category-label"
                  aria-haspopup="listbox"
                  aria-expanded={isCategoryOpen}
                  onClick={() => setIsCategoryOpen((open) => !open)}
                >
                  <span>{activeCategory}</span>
                  <span className="category-select-chevron" aria-hidden="true" />
                </button>
                {isCategoryOpen && (
                  <div className="category-select-menu" role="listbox" aria-label="Направления обучения">
                    {ALL_CATEGORIES.map((cat) => (
                      <button
                        type="button"
                        key={cat}
                        role="option"
                        aria-selected={activeCategory === cat}
                        className={`category-select-option ${activeCategory === cat ? "selected" : ""}`}
                        onClick={() => {
                          setActiveCategory(cat);
                          setIsCategoryOpen(false);
                        }}
                      >
                        <span>{cat}</span>
                        {activeCategory === cat && <span className="category-option-check" aria-hidden="true">✓</span>}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="search-section">
            <input
              type="text"
              className="search-input"
              placeholder="Поиск по курсам..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="stats-container">
            <div className="stat-card">
              <span className="stat-value">{totalCourses}</span>
              <span className="stat-label">Всего курсов</span>
            </div>
            <div className="stat-card">
              <span className="stat-value">{freeCourses}</span>
              <span className="stat-label">Бесплатных</span>
            </div>
            <div className="stat-card">
              <span className="stat-value">{paidCourses}</span>
              <span className="stat-label">Платных</span>
            </div>
          </div>

          <div className="list-header">
            <h2 className="list-title">Курсы</h2>
            {canCreate && <button className="btn-primary" onClick={openAddModal}>+ Добавить курс</button>}
          </div>

          <div className="course-grid">
            {filteredCourses.length === 0 ? (
              <div className="empty-state">
                В этой категории курсов пока нет.
              </div>
            ) : (
              filteredCourses.map((course, index) => (
                <div key={course.id} className="course-card course-card-clickable" role="button" tabIndex={0} onClick={() => navigate(`/course/${course.id}`)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); navigate(`/course/${course.id}`); } }}>
                  <div
                    className="card-image"
                    style={{
                      backgroundImage: course.imageUrl
                        ? `url(${mediaSource(course.imageUrl)})`
                        : "none",
                      backgroundSize: "cover",
                      backgroundPosition: "center",
                      backgroundColor: course.imageUrl
                        ? "transparent"
                        : "#e0e0e0",
                      height: "150px",
                      borderRadius: "8px 8px 0 0",
                    }}
                  >
                    {!course.imageUrl && (
                      <div
                        className={`placeholder-${(index % 3) + 1}`}
                        style={{
                          width: "100%",
                          height: "100%",
                          borderRadius: "8px 8px 0 0",
                        }}
                      ></div>
                    )}
                  </div>

                  <div className="card-content">
                    <h3 className="card-title">{course.title}</h3>
                    <div className="card-tags">
                      <span className="tag">
                        {course.category || course.level || "Без категории"}
                      </span>
                    </div>
                    <div className={`course-content-status ${course.contentStatus === "complete" ? "complete" : ""}`}>{course.contentStatus === "complete" ? "Курс завершён" : "Курс в разработке"}</div>
                    <div className="card-meta">
                      <span>
                        ⏱{" "}
                        {course.duration ||
                          (course.durationHours
                            ? `${course.durationHours} ч.`
                            : "Не указано")}
                      </span>
                    </div>
                    <div className="card-footer">
                      <span className="card-price">
                        {!course.price || course.price === 0 ? "Бесплатно" : `${course.price} руб.`}
                      </span>
                      <span className="course-card-open-label">Подробнее о курсе</span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {isModalOpen && (
          <CourseModal
            initialData={null}
            onClose={() => setIsModalOpen(false)}
            onSave={handleSave}
          />
        )}
      </div>

    </div>
  );
}

function CourseModal({ initialData, onClose, onSave }) {
  const [title, setTitle] = useState(initialData?.title || "");
  const [category, setCategory] = useState(initialData?.category || "");
  const [level, setLevel] = useState(initialData?.level || "Начальный");
  const [price, setPrice] = useState(initialData?.price || "");
  const [description, setDescription] = useState(
    initialData?.description || "",
  );
  const [contentStatus, setContentStatus] = useState(initialData?.contentStatus || "in_progress");
  const [image, setImage] = useState(null);
  const [fileError, setFileError] = useState("");

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (image && !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(image.type)) { setFileError("Выберите изображение JPG, PNG, WEBP или GIF."); return; }
    if (image && image.size > 5 * 1024 * 1024) { setFileError("Размер обложки не должен превышать 5 МБ."); return; }

    const formData = new FormData();
    formData.append("title", title.trim());
    formData.append("category", category);
    formData.append("level", level);
    formData.append("contentStatus", contentStatus);
    formData.append("price", Number(price) || 0);
    formData.append("description", description);
    formData.append("duration", initialData?.duration || "Не указано");

    if (image) {
      formData.append("image", image);
    }

    onSave(formData);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose} type="button">
          ✕
        </button>
        <h2 style={{ marginTop: 0, marginBottom: "20px" }}>
          {initialData ? "Редактировать курс" : "Новый курс"}
        </h2>

        <form onSubmit={handleSubmit} className="modal-form">
          <div className="form-group">
            <label className="form-label">Название курса</label>
            <input
              type="text"
              className="form-input"
              placeholder="Например: Основы Python"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={150}
              required
              autoFocus
            />
            <div className="form-hint">
              <span>От 3 до 150 символов.</span>
              <span>{title.length} / 150</span>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Категория</label>
            <select
              className="form-input"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              required
            >
              <option value="" disabled>
                — выберите —
              </option>
              {ALL_CATEGORIES.filter((cat) => cat !== "Все направления").map(
                (cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ),
              )}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Уровень</label>
            <select
              className="form-input"
              value={level}
              onChange={(e) => setLevel(e.target.value)}
            >
              <option value="Начальный">Начальный</option>
              <option value="Средний">Средний</option>
              <option value="Продвинутый">Продвинутый</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="course-content-status">Готовность курса</label>
            <select id="course-content-status" className="form-input" value={contentStatus} onChange={e=>setContentStatus(e.target.value)}><option value="in_progress">Курс в разработке</option><option value="complete">Курс завершён</option></select>
          </div>
          <div className="form-group">
            <label className="form-label">Цена (руб.)</label>
            <input
              type="number"
              className="form-input"
              placeholder="0"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Описание</label>
            <textarea
              className="form-input form-textarea"
              placeholder="Краткое описание"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={1000}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Обложка курса (картинка)</label>

            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              id="file-upload"
              style={{ display: "none" }}
              onChange={(e) => { setImage(e.target.files?.[0] || null); setFileError(""); }}
            />

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "15px",
                marginTop: "10px",
              }}
            >
              <label
                htmlFor="file-upload"
                className="btn-primary"
                style={{
                  cursor: "pointer",
                  display: "inline-block",
                  padding: "10px 15px",
                }}
              >
                Выбрать картинку
              </label>

              <span style={{ fontSize: "14px", color: "#666" }}>
                {image ? image.name : "Файл не выбран"}
              </span>
            </div>
          </div>

          {fileError && <p role="alert" style={{ color: "#b42318", fontSize: "13px", margin: "8px 0" }}>{fileError}</p>}
          <div className="modal-actions">
            <button type="submit" className="btn-primary">
              {initialData ? "Сохранить изменения" : "Сохранить курс"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
