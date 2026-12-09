import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";

const Header = ({ isAuthenticated, userRole, onLogout }) => {
  const [userInitial, setUserInitial] = useState("П");

  useEffect(() => {
    const savedName = localStorage.getItem("userName");
    if (savedName) setUserInitial(savedName.charAt(0).toUpperCase());
  }, []);

  return (
    <header
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        height: "70px",
        backgroundColor: "#6a1b9a",
        color: "white",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 30px",
        zIndex: 2000,
        boxShadow: "0 2px 15px rgba(106, 27, 154, 0.4)",
      }}
    >
      <div style={{ display: "flex", gap: "30px", alignItems: "center" }}>
        <Link to="/">
          <img
            src="/logo.svg"
            alt="Course-Platform"
            style={{
              height: "45px",
              objectFit: "contain",
              filter: "brightness(0) invert(1)",
            }}
          />
        </Link>
        <Link
          to="/"
          style={{ color: "white", textDecoration: "none", fontWeight: "500" }}
        >
          Главная
        </Link>
        {isAuthenticated && !["teacher", "admin"].includes(userRole) && (
          <Link to="/my-courses" style={{ color: "white", textDecoration: "none", fontWeight: "600" }}>Мои курсы</Link>
        )}
        {userRole === "teacher" && (
          <Link to="/teacher" style={{ color: "white", textDecoration: "none", fontWeight: "600" }}>Кабинет преподавателя</Link>
        )}
        {userRole === "admin" && (
          <Link to="/admin" style={{ color: "white", textDecoration: "none", fontWeight: "600" }}>Администрирование</Link>
        )}
      </div>

      <div
        style={{
          display: "flex",
          gap: "15px",
          alignItems: "center",
          fontSize: "15px",
        }}
      >
        {isAuthenticated ? (
          <>
            {/* Только кружок, без текста */}
            <Link
              to="/profile"
              title="Профиль"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <div
                style={{
                  width: "36px",
                  height: "36px",
                  borderRadius: "50%",
                  backgroundColor: "white",
                  display: "flex",
                  justifyContent: "center",
                  alignItems: "center",
                  color: "#6a1b9a",
                  fontWeight: "bold",
                  fontSize: "18px",
                  transition: "transform 0.2s",
                }}
              >
                {userInitial}
              </div>
            </Link>
            <span style={{ color: "#e1bee7" }}>|</span>
            <button
              onClick={onLogout}
              style={{
                background: "none",
                border: "none",
                color: "white",
                cursor: "pointer",
                fontSize: "15px",
                textDecoration: "underline",
                fontWeight: "bold",
              }}
            >
              Выйти
            </button>
          </>
        ) : (
          <>
            <span style={{ cursor: "pointer" }}>Войти</span>
            <span style={{ color: "#e1bee7" }}>|</span>
            <span style={{ cursor: "pointer" }}>Регистрация</span>
          </>
        )}
      </div>
    </header>
  );
};

export default Header;
