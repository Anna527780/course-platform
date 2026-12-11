import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { login, registerUser } from "./api";
import "./Login.css";

function Login({ onLoginSuccess }) {
  const location = useLocation();
  const navigate = useNavigate();
  
  const [mode, setMode] = useState(location.pathname === "/register" ? "register" : "login");

  // Keep the form mode in sync when navigating between /login and /register.
  useEffect(() => {
    setMode(location.pathname === "/register" ? "register" : "login");
    setError("");
    setSuccess("");
    setPassword("");
  }, [location.pathname]);

 
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [selectedRole, setSelectedRole] = useState("student");


  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      if (mode === "login") {
        const response = await login(email, password);
        localStorage.setItem("token", response.data.token);
        onLoginSuccess(response.data.user);
        navigate(location.state?.from || "/", { replace: true });
      } else {
      
        await registerUser(email, password, selectedRole);
        setSuccess("Регистрация успешна! Теперь войдите.");
        setMode("login");
        setPassword("");
        navigate("/login", { replace: true, state: location.state }); 
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          (mode === "login"
            ? "Неверный email или пароль"
            : "Ошибка при регистрации"),
      );
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (newMode) => {
    setMode(newMode);
    navigate(newMode === "register" ? "/register" : "/login", { replace: true, state: location.state });
    setError("");
    setSuccess("");
    setPassword("");
  };

  return (
    <div className="login-page">
      <div className="login-container">
     
        <div className="login-left">
          <h1>{mode === "login" ? "Вход" : "Регистрация"}</h1>
          <p>
            {mode === "login"
              ? "Авторизуйтесь, используя ваш email и пароль"
              : "Создайте аккаунт, чтобы начать обучение"}
          </p>
        </div>

       
        <div className="login-right">
          <form onSubmit={handleSubmit} className="login-form">
            {error && <div className="login-error">{error}</div>}
            {success && (
              <div
                className="login-error"
                style={{ background: "#e5ffe5", color: "#2e7d32" }}
              >
                {success}
              </div>
            )}

            <input
              type="email"
              placeholder="Email"
              className="login-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            {mode === "register" && (
              <div className="login-role-field">
                <label htmlFor="register-role">Тип аккаунта</label>
                <select id="register-role" className="login-input login-role-select" value={selectedRole} onChange={(e) => setSelectedRole(e.target.value)}>
                  <option value="student">Студент — хочу проходить курсы</option>
                  <option value="teacher">Преподаватель — хочу создавать курсы</option>
                </select>
              </div>
            )}

            <input
              type="password"
              placeholder="Пароль"
              className="login-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={mode === "register" ? 6 : undefined}
            />

            <button type="submit" disabled={loading} className="login-btn">
              {loading
                ? "Загрузка..."
                : mode === "login"
                  ? "Войти"
                  : "Зарегистрироваться"}
            </button>

          
            <p
              style={{
                textAlign: "center",
                marginTop: "15px",
                fontSize: "14px",
                color: "#666",
              }}
            >
              {mode === "login" ? "Нет аккаунта? " : "Уже есть аккаунт? "}
              <span
                onClick={() =>
                  switchMode(mode === "login" ? "register" : "login")
                }
                style={{
                  color: "#8B5CF6",
                  cursor: "pointer",
                  fontWeight: "bold",
                }}
              >
                {mode === "login" ? "Зарегистрироваться" : "Войти"}
              </span>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}

export default Login;
