import { useState } from "react";
import { login } from "./api";
import "./Login.css"; // Создадим этот файл чуть ниже

function Login({ onLoginSuccess }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await login(email, password);
      localStorage.setItem("token", response.data.token);
      onLoginSuccess();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Ошибка входа. Проверьте email и пароль.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-container">
        {/* Левая часть с заголовком */}
        <div className="login-left">
          <h1>Вход</h1>
          <p>Авторизуйтесь, используя ваш email и пароль</p>
        </div>

        {/* Правая часть с формой */}
        <div className="login-right">
          <form onSubmit={handleSubmit} className="login-form">
            {error && <div className="login-error">{error}</div>}

            <div className="input-group">
            
              <input
                type="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="input-group">
              
              <input
                type="password"
                placeholder="Пароль"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <button type="submit" disabled={loading} className="login-btn">
              {loading ? "Загрузка..." : "Войти"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default Login;
