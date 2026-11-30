import { useState, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./Login";
import CourseList from "./CourseList";
import Profile from "./Profile";
import Header from "./Header";

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (token) setIsAuthenticated(true);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("userName"); // Очищаем имя при выходе
    setIsAuthenticated(false);
  };

  return (
    // BrowserRouter оборачивает ВСЁ приложение
    <BrowserRouter>
      <div style={{ backgroundColor: "#f8f6fc", minHeight: "100vh" }}>
        {/* Header теперь внутри BrowserRouter, поэтому Link работает */}
        <Header isAuthenticated={isAuthenticated} onLogout={handleLogout} />

        <div style={{ paddingTop: "70px" }}>
          {!isAuthenticated ? (
            <Login onLoginSuccess={() => setIsAuthenticated(true)} />
          ) : (
            <Routes>
              <Route path="/" element={<CourseList />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          )}
        </div>
      </div>
    </BrowserRouter>
  );
}

export default App;
