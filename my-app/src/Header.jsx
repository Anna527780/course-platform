import React, { useState, useEffect, useCallback } from "react";
import { Link, useLocation } from "react-router-dom";
import api from "./api";
import Avatar from "./Avatar";
import "./Header.css";

const Header = ({ isAuthenticated, userRole, onLogout }) => {
  const [userAvatar, setUserAvatar] = useState("");
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const location = useLocation();

  const loadUnread = useCallback(async () => {
    if (!isAuthenticated) { setUnreadCount(0); setUnreadMessages(0); return; }
    try {
      const [notifications, messages] = await Promise.allSettled([
        api.get("/notifications/unread-count"),
        api.get("/support/unread-count"),
      ]);
      if (notifications.status === "fulfilled") setUnreadCount(Number(notifications.value.data.count) || 0);
      if (messages.status === "fulfilled") setUnreadMessages(Number(messages.value.data.count) || 0);
    } catch { /* Ошибка счётчиков не должна блокировать навигацию. */ }
  }, [isAuthenticated]);

  useEffect(() => {
    let active = true;
    setUserAvatar("");
    if (!isAuthenticated) return;
    const loadAvatar = async () => {
      try {
        const { data } = await api.get("/auth/profile");
        if (active) setUserAvatar(data.user?.avatar || "");
      } catch { if (active) setUserAvatar(""); }
    };
    loadAvatar();
    window.addEventListener("profile-updated", loadAvatar);
    return () => { active = false; window.removeEventListener("profile-updated", loadAvatar); };
  }, [isAuthenticated, userRole]);

  useEffect(() => {
    loadUnread();
    if (!isAuthenticated) return undefined;
    const timer = window.setInterval(loadUnread, 5000);
    window.addEventListener("focus", loadUnread);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", loadUnread); };
  }, [isAuthenticated, location.pathname, loadUnread]);

  return (
    <header className="site-header">
      <div className="site-header-brand-nav">
        <Link to="/"><img src="/logo.svg" alt="Course-Platform" className="site-header-logo" /></Link>
        <Link className="site-header-link site-header-home" to="/">Главная</Link>
        {isAuthenticated && !["teacher", "admin"].includes(userRole) && <Link className="site-header-link" to="/my-courses">Мои курсы</Link>}
        {userRole === "teacher" && <Link className="site-header-link" to="/teacher">Кабинет преподавателя</Link>}
        {userRole === "admin" && <Link className="site-header-link" to="/admin">Администрирование</Link>}
      </div>
      <div className="site-header-actions">
        {isAuthenticated ? <>
          <Link to="/messages" title={unreadMessages ? `Непрочитанных сообщений: ${unreadMessages}` : "Сообщения"} aria-label="Сообщения" className="site-header-icon site-header-messages">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" />
            </svg>
            {unreadMessages > 0 && <span style={{ position: "absolute", top: -5, right: -5, minWidth: 17, height: 17, padding: "0 3px", borderRadius: 10, background: "#ff3b55", border: "2px solid white", color: "white", fontSize: 10, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>{unreadMessages > 99 ? "99+" : unreadMessages}</span>}
          </Link>
          <Link to="/profile/notifications" title={unreadCount ? `Непрочитанных уведомлений: ${unreadCount}` : "Уведомления"} aria-label="Уведомления" className="site-header-icon">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
              <path d="M10 21h4" />
            </svg>
            {unreadCount > 0 && <span style={{ position: "absolute", top: 0, right: 0, width: 10, height: 10, borderRadius: "50%", background: "#ff3b55", border: "2px solid white" }} />}
          </Link>
          <Link to="/profile" title="Профиль" className="site-header-profile">
            <div className="site-header-avatar"><Avatar src={userAvatar} size={36} style={{width:"100%",height:"100%"}} alt="Профиль" /></div>
          </Link>
          <span className="site-header-divider">|</span>
          <button onClick={onLogout} className="site-header-logout">Выйти</button>
        </> : <>
          <Link className="site-header-auth-link" to="/login">Войти</Link><span className="site-header-divider">|</span><Link className="site-header-auth-link" to="/register">Регистрация</Link>
        </>}
      </div>
    </header>
  );
};

export default Header;
