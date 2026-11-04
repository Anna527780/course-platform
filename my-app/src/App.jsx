import { useState, useEffect } from "react";
import Login from "./Login";
import CourseList from "./CourseList"; // Твой компонент из ЛР №4

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (token) setIsAuthenticated(true);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("token");
    setIsAuthenticated(false);
  };

    return (
      <div style={{ backgroundColor: "#f8f6fc", minHeight: "100vh" }}>
        {isAuthenticated ? (
          <div>
            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                padding: "20px",
              }}
            >
              <button
                onClick={handleLogout}
                className="btn-primary"
                style={{
                  padding: "10px 20px",
                  fontSize: "15px",
                  borderRadius: "8px",
                  cursor: "pointer",
                }}
              >
                Выйти
              </button>
            </div>
            <CourseList />
          </div>
        ) : (
          <Login onLoginSuccess={() => setIsAuthenticated(true)} />
        )}
      </div>
    );
}

export default App;
