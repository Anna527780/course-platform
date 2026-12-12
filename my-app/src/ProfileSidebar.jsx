import Avatar from "./Avatar";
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
      <Avatar src={user?.avatar} size={100} />
      <h3>{user?.nickname || "Пользователь"}</h3>
      <p>{role}</p>
    </div>
    <nav className="account-sidebar-nav">
      <Link to="/profile" style={linkStyle("/profile")}>Профиль</Link>
      <Link to="/profile/security" style={linkStyle("/profile/security")}>Безопасность</Link>
      <Link to="/profile/notifications" style={linkStyle("/profile/notifications")}>Уведомления</Link>
      {user?.role === "admin" && <Link to="/profile/certificates" style={linkStyle("/profile/certificates")}>Выданные сертификаты</Link>}
      {user?.role === "admin" && <Link to="/admin/users" state={{ returnTo: "/profile" }} style={linkStyle("/admin/users")}>Пользователи</Link>}
      {user?.role === "user" && <Link to="/profile/subscriptions" style={linkStyle("/profile/subscriptions")}>Подписки и покупки</Link>}
      {user?.role === "user" && <Link to="/profile/certificates" style={linkStyle("/profile/certificates")}>Сертификаты</Link>}
      {user?.role === "user" && <Link to="/my-courses" style={{...linkStyle("/my-courses"), color:"#6a1b9a"}}>Мои курсы</Link>}
      {user && user.role !== "admin" && <Link to="/profile/support" style={linkStyle("/profile/support")}>Техподдержка</Link>}
    </nav>
  </aside>;
}
