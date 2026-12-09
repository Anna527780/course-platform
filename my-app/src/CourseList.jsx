import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { fetchCourses, addCourse, deleteCourse, updateCourse } from "./api";
import "./CourseList.css";
import Chat from "./Chat";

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

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState(null);

  const [notification, setNotification] = useState(null);

  const [activeChat, setActiveChat] = useState(null);
  const [userEmail, setUserEmail] = useState("");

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

    // ИЗМЕНЕНИЕ: Берем никнейм (userName), иначе email, иначе "Студент"
    const savedName =
      localStorage.getItem("userName") ||
      localStorage.getItem("userEmail") ||
      "Студент";
    setUserEmail(savedName);
  }, []);

  useEffect(() => {
    document.title = `Курсы (${courses.length}) — Платформа`;
  }, [courses.length]);

  const handleDelete = async (id) => {
    const deletedCourse = courses.find((c) => c.id === id);
    if (!deletedCourse) return;

    setCourses((prev) => prev.filter((c) => c.id !== id));
    try {
      await deleteCourse(id);
      showNotify("Курс удалён", "success");
    } catch (err) {
      setCourses((prev) => [...prev, deletedCourse]);
      showNotify(
        err.response?.data?.message ||
          "Ошибка при удалении (нужны права админа)",
      );
    }
  };

  const handleSave = async (formData) => {
    const isEditing = !!editingCourse;

    const optimisticData = {
      title: formData.get("title"),
      category: formData.get("category"),
      level: formData.get("level"),
      price: Number(formData.get("price")),
      description: formData.get("description"),
      duration: formData.get("duration"),
      imageUrl: formData.get("image")
        ? URL.createObjectURL(formData.get("image"))
        : isEditing
          ? editingCourse.imageUrl
          : null,
    };

    if (isEditing) {
      const oldCourse = editingCourse;
      setCourses((prev) =>
        prev.map((c) =>
          c.id === oldCourse.id ? { ...c, ...optimisticData } : c,
        ),
      );
      setIsModalOpen(false);

      try {
        const response = await updateCourse(oldCourse.id, formData);
        setCourses((prev) =>
          prev.map((c) => (c.id === oldCourse.id ? response.data : c)),
        );
        showNotify("Курс обновлён!", "success");
      } catch (err) {
        setCourses((prev) =>
          prev.map((c) => (c.id === oldCourse.id ? oldCourse : c)),
        );
        showNotify(err.response?.data?.message || "Ошибка при обновлении");
      }
    } else {
      const tempId = Date.now();
      const optimisticCourse = { ...optimisticData, id: tempId };
      setCourses((prev) => [...prev, optimisticCourse]);
      setIsModalOpen(false);

      try {
        const response = await addCourse(formData);
        setCourses((prev) =>
          prev.map((c) => (c.id === tempId ? response.data : c)),
        );
        showNotify("Курс добавлен!", "success");
      } catch (err) {
        setCourses((prev) => prev.filter((c) => c.id !== tempId));
        showNotify(err.response?.data?.message || "Ошибка при добавлении");
      }
    }
  };

  const openAddModal = () => {
    setEditingCourse(null);
    setIsModalOpen(true);
  };

  const openEditModal = (course) => {
    setEditingCourse(course);
    setIsModalOpen(true);
  };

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
          paddingRight: activeChat ? "20px" : "0",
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
            {ALL_CATEGORIES.map((cat) => (
              <button
                key={cat}
                className={`category-pill ${activeCategory === cat ? "active" : ""}`}
                onClick={() => setActiveCategory(cat)}
              >
                {cat}
              </button>
            ))}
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
            <button className="btn-primary" onClick={openAddModal}>
              + Добавить курс
            </button>
          </div>

          <div className="course-grid">
            {filteredCourses.length === 0 ? (
              <div className="empty-state">
                В этой категории курсов пока нет.
              </div>
            ) : (
              filteredCourses.map((course, index) => (
                <div key={course.id} className="course-card">
                  <div
                    className="card-image"
                    style={{
                      backgroundImage: course.imageUrl
                        ? `url(http://localhost:3000${course.imageUrl})`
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
                        {!course.price || course.price === 0
                          ? "Бесплатно"
                          : `${course.price} руб.`}
                      </span>
                      <div
                        style={{
                          display: "flex",
                          gap: "10px",
                          alignItems: "center",
                          flexWrap: "wrap",
                        }}
                      >
                        <button
                          onClick={() => navigate(`/learn/${course.id}`)}
                          title="Начать обучение"
                          style={{
                            border: "none",
                            borderRadius: "8px",
                            padding: "8px 12px",
                            background: "#eaf7ef",
                            color: "#27834c",
                            cursor: "pointer",
                            fontWeight: 600,
                          }}
                        >
                          Обучаться →
                        </button>
                        <button
                          onClick={() => navigate(`/courses/${course.id}`)}
                          title="Открыть программу курса"
                          style={{
                            border: "none",
                            borderRadius: "8px",
                            padding: "8px 12px",
                            background: "#f1eafe",
                            color: "#6a1b9a",
                            cursor: "pointer",
                            fontWeight: 600,
                          }}
                        >
                          Уроки →
                        </button>
                        <button
                          onClick={() =>
                            setActiveChat({
                              id: course.id,
                              title: course.title,
                            })
                          }
                          title="Открыть чат курса"
                          style={{
                            background: "none",
                            border: "none",
                            cursor: "pointer",
                            fontSize: "16px",
                            color: "#1a73e8",
                          }}
                        >
                          💬
                        </button>

                        <button
                          onClick={() => openEditModal(course)}
                          title="Редактировать"
                          style={{
                            background: "none",
                            border: "none",
                            cursor: "pointer",
                            fontSize: "16px",
                            color: "#1a73e8",
                          }}
                        >
                          ✎
                        </button>
                        <button
                          className="btn-delete-icon"
                          onClick={() => handleDelete(course.id)}
                          title="Удалить"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {isModalOpen && (
          <CourseModal
            initialData={editingCourse}
            onClose={() => setIsModalOpen(false)}
            onSave={handleSave}
          />
        )}
      </div>

      {activeChat && activeChat.id && (
        <div
          style={{
            width: "350px",
            flexShrink: 0,
            backgroundColor: "white",
            boxShadow: "-4px 0 15px rgba(0,0,0,0.1)",
            zIndex: 1000,
            position: "sticky",
            top: "70px",
            height: "calc(100vh - 70px)",
            transition: "all 0.3s ease",
          }}
        >
          <Chat
            key={activeChat.id}
            courseId={activeChat.id}
            courseTitle={activeChat.title}
            userEmail={userEmail}
            onClose={() => setActiveChat(null)}
          />
        </div>
      )}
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
  const [image, setImage] = useState(null);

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

    const formData = new FormData();
    formData.append("title", title.trim());
    formData.append("category", category);
    formData.append("level", level);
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
              accept="image/*"
              id="file-upload"
              style={{ display: "none" }}
              onChange={(e) => setImage(e.target.files[0])}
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
