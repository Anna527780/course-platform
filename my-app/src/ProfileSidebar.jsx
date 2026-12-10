import { Link, useLocation } from "react-router-dom";

export default function ProfileSidebar({ user }) {
  const location = useLocation();
  const active = (path) => location.pathname === path;
  const linkStyle = (path) => ({
    display: "block", color: active(path) ? "#6a1b9a" : "#51445f",
    textDecoration: "none", fontWeight: active(path) ? 700 : 500,
  });
  const role = user?.role === "admin" ? "Администратор" : user?.role === "teacher" ? "Преподаватель" : "Студент";
  return <aside className="account-sidebar">
    <div className="account-sidebar-user">
      <img src={user?.avatar || "https://cdn-icons-png.flaticon.com/512/149/149071.png"} alt="" />
      <h3>{user?.nickname || "Пользователь"}</h3>
      <p>{role}</p>
    </div>
    <nav className="account-sidebar-nav">
      <Link to="/profile" style={linkStyle("/profile")}>Профиль</Link>
      <Link to="/profile/security" style={linkStyle("/profile/security")}>Безопасность</Link>
      <Link to="/profile/notifications" style={linkStyle("/profile/notifications")}>Уведомления</Link>
      {user?.role === "user" && <Link to="/profile/subscriptions" style={linkStyle("/profile/subscriptions")}>Подписки и покупки</Link>}
      {user?.role === "user" && <Link to="/profile/certificates" style={linkStyle("/profile/certificates")}>Сертификаты</Link>}
      {user?.role !== "admin" && <Link to="/profile/support" style={linkStyle("/profile/support")}>Техподдержка</Link>}
      {user?.role === "user" && <Link to="/my-courses" style={{...linkStyle("/my-courses"), color:"#6a1b9a"}}>Мои курсы</Link>}
    </nav>
  </aside>;
}
