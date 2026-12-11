import React, { useState, useEffect, useCallback } from "react";
import { Link, useLocation } from "react-router-dom";
import api from "./api";

const Header = ({ isAuthenticated, userRole, onLogout }) => {
  const [userInitial, setUserInitial] = useState("П");
  const [unreadCount, setUnreadCount] = useState(0);
  const location = useLocation();

  const loadUnread = useCallback(async () => {
    if (!isAuthenticated) { setUnreadCount(0); return; }
    try {
      const { data } = await api.get("/notifications/unread-count");
      setUnreadCount(Number(data.count) || 0);
    } catch { /* Ошибка счётчика не должна блокировать навигацию. */ }
  }, [isAuthenticated]);

  useEffect(() => {
    const savedName = localStorage.getItem("userName");
    if (savedName) setUserInitial(savedName.charAt(0).toUpperCase());
  }, []);

  useEffect(() => {
    loadUnread();
    if (!isAuthenticated) return undefined;
    const timer = window.setInterval(loadUnread, 20000);
    return () => window.clearInterval(timer);
  }, [isAuthenticated, location.pathname, loadUnread]);

  return (
    <header style={{ position: "fixed", top: 0, left: 0, right: 0, height: "70px", backgroundColor: "#6a1b9a", color: "white", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 30px", zIndex: 2000, boxShadow: "0 2px 15px rgba(106, 27, 154, 0.4)" }}>
      <div style={{ display: "flex", gap: "30px", alignItems: "center" }}>
        <Link to="/"><img src="/logo.svg" alt="Course-Platform" style={{ height: "45px", objectFit: "contain", filter: "brightness(0) invert(1)" }} /></Link>
        <Link to="/" style={{ color: "white", textDecoration: "none", fontWeight: "500" }}>Главная</Link>
        {isAuthenticated && !["teacher", "admin"].includes(userRole) && <Link to="/my-courses" style={{ color: "white", textDecoration: "none", fontWeight: "600" }}>Мои курсы</Link>}
        {userRole === "teacher" && <Link to="/teacher" style={{ color: "white", textDecoration: "none", fontWeight: "600" }}>Кабинет преподавателя</Link>}
        {userRole === "admin" && <Link to="/admin" style={{ color: "white", textDecoration: "none", fontWeight: "600" }}>Администрирование</Link>}
      </div>
      <div style={{ display: "flex", gap: "15px", alignItems: "center", fontSize: "15px" }}>
        {isAuthenticated ? <>
          <Link to="/profile/notifications" title={unreadCount ? `Непрочитанных уведомлений: ${unreadCount}` : "Уведомления"} aria-label="Уведомления" style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center", width: 36, height: 36, borderRadius: "50%", backgroundColor: "white", color: "#6a1b9a", textDecoration: "none" }}>
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
              <path d="M10 21h4" />
            </svg>
            {unreadCount > 0 && <span style={{ position: "absolute", top: 0, right: 0, width: 10, height: 10, borderRadius: "50%", background: "#ff3b55", border: "2px solid white" }} />}
          </Link>
          <Link to="/profile" title="Профиль" style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none" }}>
            <div style={{ width: 36, height: 36, borderRadius: "50%", backgroundColor: "white", display: "flex", justifyContent: "center", alignItems: "center", color: "#6a1b9a", fontWeight: "bold", fontSize: "18px" }}>{userInitial}</div>
          </Link>
          <span style={{ color: "#e1bee7" }}>|</span>
          <button onClick={onLogout} style={{ background: "none", border: "none", color: "white", cursor: "pointer", fontSize: "15px", textDecoration: "underline", fontWeight: "bold" }}>Выйти</button>
        </> : <>
          <Link to="/login" style={{ color: "white", textDecoration: "none" }}>Войти</Link><span style={{ color: "#e1bee7" }}>|</span><Link to="/register" style={{ color: "white", textDecoration: "none" }}>Регистрация</Link>
        </>}
      </div>
    </header>
  );
};

export default Header;
