import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "./api";
import Breadcrumbs from "./Breadcrumbs";
import ProfileSidebar from "./ProfileSidebar";
import "./AccountPages.css";

const iconFor = (type) => type === "moderation" ? "✎" : type === "security" ? "⌑" : type === "support" ? "✉" : type === "certificate" ? "★" : type === "teacher" ? "✉" : "●";
const labelFor = (type) => type === "moderation" ? "Модерация" : type === "security" ? "Безопасность" : type === "support" ? "Техподдержка" : type === "certificate" ? "Сертификаты" : type === "teacher" ? "Преподаватель" : type === "admin" ? "Сообщение администратора" : "Системное";

export default function ProfileNotifications() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const [profile, response] = await Promise.all([api.get("/auth/profile"), api.get("/notifications")]);
      setUser(profile.data.user);
      setNotifications(response.data.notifications || []);
    } catch (err) {
      setError(err.response?.data?.message || "Не удалось загрузить уведомления");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); const timer = window.setInterval(load, 5000); window.addEventListener("focus", load); return () => { window.clearInterval(timer); window.removeEventListener("focus", load); }; }, [load]);

  const markAllRead = async () => {
    setBusy(true);
    try {
      await api.patch("/notifications/read-all");
      setNotifications(current => current.map(item => ({ ...item, isRead: item.pending ? false : true })));
    } catch (err) {
      setError(err.response?.data?.message || "Не удалось обновить уведомления");
    } finally { setBusy(false); }
  };

  const openNotification = async (item) => {
    if (!item.isRead && !item.pending) {
      try {
        await api.patch(`/notifications/${item.id}/read`);
        setNotifications(current => current.map(n => n.id === item.id ? { ...n, isRead: true } : n));
      } catch (err) {
        setError(err.response?.data?.message || "Не удалось отметить уведомление прочитанным");
        return;
      }
    }
    if (item.link) navigate(item.link, {state:{returnTo:"/profile/notifications"}});
  };

  const removeNotifications = async (id) => {
    if (busy) return;
    if (id == null && !window.confirm("Удалить все уведомления? Активные заявки на модерацию сохранятся.")) return;
    setBusy(true);
    try {
      await api.delete(id == null ? "/notifications" : "/notifications/" + id);
      setNotifications(current => current.filter(item => item.pending || (id != null && item.id !== id)));
      window.dispatchEvent(new Event("notifications-updated"));
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Не удалось удалить уведомления");
    } finally { setBusy(false); }
  };

  const unread = notifications.filter(item => !item.isRead && !item.pending).length;

  return <main className="account-layout">
    <div style={{ width: "100%" }}>
      <Breadcrumbs items={[{ label: "Профиль", to: "/profile" }, { label: "Уведомления" }]} />
      <div className="account-layout" style={{ margin: "18px 0 0", padding: 0 }}>
        <ProfileSidebar user={user} />
        <section className="account-panel">
          <div className="account-notifications-heading">
            <div><h1>Уведомления</h1><p className="account-panel-subtitle">{user?.role === "admin" ? "Заявки на модерацию и важные события платформы." : "Сообщения администратора и важные события вашего аккаунта."}</p></div>
            <div className="notification-tools">{unread > 0 && <button className="account-primary" disabled={busy} onClick={markAllRead}>Отметить всё прочитанным</button>}{notifications.some(item => !item.pending) && <button type="button" className="notification-clear" disabled={busy} onClick={() => removeNotifications(null)}>Очистить все</button>}</div>
          </div>
          {error && <div className="account-message error">{error}</div>}
          {loading ? <div className="account-empty">Загружаем уведомления…</div> :
            notifications.length === 0 ? <div className="account-empty"><h2>Пока нет уведомлений</h2><p>Здесь появятся сообщения администратора и технические уведомления.</p></div> :
              <div className="account-notification-list">
                {notifications.map(item => <div className="notification-entry" key={item.id}><button type="button" className={"account-notification " + (item.isRead ? "read" : "unread")} onClick={() => openNotification(item)}>
                  <span className="account-notification-icon">{iconFor(item.type)}</span>
                  <span className="account-notification-body"><span className="account-notification-top"><strong>{item.title}</strong><small>{labelFor(item.type)} · {new Date(item.createdAt).toLocaleString("ru-RU")}</small></span><span>{String(item.message || "").replace(/\[course:\d+:deleted\]\s*/g, "")}</span>{item.link && <small className="account-notification-action">{item.pending ? "Рассмотреть заявку" : item.type === "support" ? "Открыть обращение" : "Перейти к материалу"}</small>}</span>
                  {!item.isRead && <span className="account-notification-dot" aria-label={item.pending ? "Ожидает решения" : "Не прочитано"} />}
                </button>{!item.pending && <button type="button" className="notification-remove" disabled={busy} title="Удалить уведомление" aria-label="Удалить уведомление" onClick={() => removeNotifications(item.id)}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18M8 6V4h8v2M5 6l1 14h12l1-14M10 10v6M14 10v6"/></svg></button>}</div>)}
              </div>}
        </section>
      </div>
    </div>
  </main>;
}
