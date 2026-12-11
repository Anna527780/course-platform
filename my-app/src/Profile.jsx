import React, { useState, useEffect } from "react";
import axios from "axios";
import { Link } from "react-router-dom";
import "./AccountPages.css";

const Profile = () => {
  const [userData, setUserData] = useState({
    nickname: "", // Теперь только ник
    email: "",
    bio: "",
    avatar: "",
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);

  // Загружаем данные с сервера при открытии страницы
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const token = localStorage.getItem("token");
        const response = await axios.get(
          "http://localhost:3000/api/auth/profile",
          {
            headers: { Authorization: `Bearer ${token}` },
          },
        );
        const user = response.data.user;
        setUserData(user);

        // Сохраняем имя (ник) в localStorage для шапки
        if (user.nickname) {
          localStorage.setItem("userName", user.nickname);
        } else if (user.email) {
          localStorage.setItem("userName", user.email);
        }
      } catch (err) {
        setError(
          "Не удалось загрузить данные профиля. Возможно, сессия истекла.",
        );
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setUserData((prev) => ({ ...prev, [name]: value }));
    setSaved(false);
  };

  const handleSave = async () => {
    try {
      const token = localStorage.getItem("token");
      await axios.put("http://localhost:3000/api/auth/profile", userData, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setSaved(true);

      // Сохраняем имя (ник) в localStorage при успешном сохранении
      if (userData.nickname) {
        localStorage.setItem("userName", userData.nickname);
      } else if (userData.email) {
        localStorage.setItem("userName", userData.email);
      }

      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      alert(
        "Ошибка при сохранении профиля: " +
          (err.response?.data?.message || err.message),
      );
    }
  };

  if (loading)
    return (
      <div style={{ textAlign: "center", marginTop: "100px" }}>
        Загрузка профиля...
      </div>
    );
  if (error)
    return (
      <div style={{ textAlign: "center", marginTop: "100px", color: "red" }}>
        {error}
      </div>
    );

  return (
    <div
      className="profile-page"
      style={{
        display: "flex",
        gap: "30px",
        maxWidth: "1200px",
        margin: "40px auto",
        padding: "0 20px",
      }}
    >
      {/* ЛЕВОЕ МЕНЮ */}
      <div
        className="profile-sidebar"
        style={{
          width: "250px",
          backgroundColor: "white",
          borderRadius: "10px",
          padding: "20px",
          boxShadow: "0 2px 10px rgba(0,0,0,0.05)",
          height: "fit-content",
        }}
      >
        <div
          className="profile-sidebar-user"
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            borderBottom: "1px solid #eee",
            paddingBottom: "20px",
            marginBottom: "20px",
          }}
        >
          <img
            src={
              userData.avatar ||
              "https://cdn-icons-png.flaticon.com/512/149/149071.png"
            }
            alt="Avatar"
            style={{
              width: "100px",
              height: "100px",
              borderRadius: "50%",
              objectFit: "cover",
              marginBottom: "15px",
              backgroundColor: "#eee",
            }}
          />
          <h3 style={{ margin: 0 }}>{userData.nickname || "Пользователь"}</h3>
          <p style={{ color: "#888", fontSize: "14px", margin: "5px 0" }}>
            {userData.role === "admin" ? "Администратор" : userData.role === "teacher" ? "Преподаватель" : "Студент"}
          </p>
        </div>

        <ul
          className="profile-nav"
          style={{
            listStyle: "none",
            padding: 0,
            margin: 0,
            display: "flex",
            flexDirection: "column",
            gap: "15px",
            color: "#555",
          }}
        >
          <li
            style={{ fontWeight: "bold", color: "#6a1b9a", cursor: "pointer" }}
          >
            Профиль
          </li>
          {userData.role !== "teacher" && userData.role !== "admin" && <li><Link to="/my-courses" style={{ color: "#6a1b9a", textDecoration: "none" }}>Мои курсы</Link></li>}
          <li><Link to="/profile/security" style={{ color: "#51445f", textDecoration: "none" }}>Безопасность</Link></li>
          <li><Link to="/profile/notifications" style={{ color: "#51445f", textDecoration: "none" }}>Уведомления</Link></li>
          {userData.role === "user" && <li><Link to="/profile/subscriptions" style={{ color: "#6a1b9a", textDecoration: "none", fontWeight: 600 }}>Подписки и покупки</Link></li>}
          {userData.role === "user" && <li><Link to="/profile/certificates" style={{ color: "#51445f", textDecoration: "none" }}>Сертификаты</Link></li>}
          {userData.role !== "admin" && <li><Link to="/profile/support" style={{ color: "#51445f", textDecoration: "none" }}>Техподдержка</Link></li>}
        </ul>
      </div>

      {/* ПРАВАЯ ЧАСТЬ */}
      <div
        className="profile-main"
        style={{
          flex: 1,
          backgroundColor: "white",
          borderRadius: "10px",
          padding: "30px",
          boxShadow: "0 2px 10px rgba(0,0,0,0.05)",
        }}
      >
        <h2
          style={{
            marginTop: 0,
            borderBottom: "1px solid #eee",
            paddingBottom: "15px",
          }}
        >
          Публичный профиль
        </h2>

        <div style={{ marginTop: "25px" }}>
          <h4 style={{ marginBottom: "15px" }}>Основные сведения</h4>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "15px",
              maxWidth: "650px",
            }}
          >
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "14px",
                  marginBottom: "5px",
                  color: "#555",
                }}
              >
                Никнейм
              </label>
              <input
                type="text"
                name="nickname"
                value={userData.nickname || ""}
                onChange={handleChange}
                style={{
                  width: "100%",
                  padding: "10px",
                  borderRadius: "6px",
                  border: "1px solid #ccc",
                  boxSizing: "border-box",
                }}
              />
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "14px",
                  marginBottom: "5px",
                  color: "#555",
                }}
              >
                Email (нельзя изменить)
              </label>
              <input
                type="email"
                value={userData.email || ""}
                disabled
                style={{
                  width: "100%",
                  padding: "10px",
                  borderRadius: "6px",
                  border: "1px solid #eee",
                  backgroundColor: "#f9f9f9",
                  boxSizing: "border-box",
                  color: "#888",
                }}
              />
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "14px",
                  marginBottom: "5px",
                  color: "#555",
                }}
              >
                Ссылка на аватар
              </label>
              <input
                type="text"
                name="avatar"
                value={userData.avatar || ""}
                onChange={handleChange}
                placeholder="https://..."
                style={{
                  width: "100%",
                  padding: "10px",
                  borderRadius: "6px",
                  border: "1px solid #ccc",
                  boxSizing: "border-box",
                }}
              />
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "14px",
                  marginBottom: "5px",
                  color: "#555",
                }}
              >
                О себе
              </label>
              <textarea
                name="bio"
                value={userData.bio || ""}
                onChange={handleChange}
                rows="4"
                style={{
                  width: "100%",
                  padding: "10px",
                  borderRadius: "6px",
                  border: "1px solid #ccc",
                  boxSizing: "border-box",
                  resize: "vertical",
                }}
              />
            </div>

            <button
              onClick={handleSave}
              style={{
                marginTop: "20px",
                padding: "12px 20px",
                backgroundColor: "#6a1b9a",
                color: "white",
                border: "none",
                borderRadius: "6px",
                fontSize: "16px",
                cursor: "pointer",
                fontWeight: "bold",
              }}
            >
              {saved ? "Сохранено!" : "Сохранить изменения"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;
