import { useState, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from "react-router-dom";
import Login from "./Login";
import CourseList from "./CourseList";
import LessonPage, { LessonEditorPage } from "./LessonPage";
import Profile from "./Profile";
import ProfileSecurity from "./ProfileSecurity";
import ProfileSubscriptions from "./ProfileSubscriptions";
import ProfileNotifications from "./ProfileNotifications";
import ProfileCertificates from "./ProfileCertificates";
import ProfileSupport from "./ProfileSupport";
import MessagesPage from "./MessagesPage";
import AdminUsersPage from "./AdminUsersPage";
import AdminSupportPage from "./AdminSupportPage";
import Header from "./Header";
import TeacherDashboard from "./TeacherDashboard";
import TeacherCourseStudents from "./TeacherCourseStudents";
import TeacherTestsPage from "./TeacherTestsPage";
import StudentCoursePage from "./StudentCoursePage";
import CourseDialogue from "./CourseDialogue";
import StudentLessonPage from "./StudentLessonPage";
import CourseOverviewPage from "./CourseOverviewPage";
import DemoPaymentPage from "./DemoPaymentPage";
import TeacherCourseEditor from "./TeacherCourseEditor";
import MyCoursesPage from "./MyCoursesPage";
import PurchaseHistoryPage from "./PurchaseHistoryPage";
import AdminCertificatePage from "./AdminCertificatePage";
import AdminDashboard from "./AdminDashboard";
import { fetchProfile } from "./api";

function AppContent() {
  const location = useLocation();
  const navigate = useNavigate();
  const [isAuthenticated, setIsAuthenticated] = useState(() => Boolean(localStorage.getItem("token")));
  const [authChecked, setAuthChecked] = useState(false);
  const [userRole, setUserRole] = useState("");

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      setIsAuthenticated(false);
      setAuthChecked(true);
      return;
    }
    fetchProfile()
      .then((response) => {
        setUserRole(response.data.user.role);
        setIsAuthenticated(true);
      })
      .catch(() => {
        localStorage.removeItem("token");
        setUserRole("");
        setIsAuthenticated(false);
      })
      .finally(() => setAuthChecked(true));
  }, []);

  const handleLoginSuccess = (user) => {
    setUserRole(user?.role || "");
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("userName");
    localStorage.removeItem("userEmail");
    setUserRole("");
    setIsAuthenticated(false);
    navigate("/", { replace: true });
  };

  const guard = (element, allowed = true) => {
    if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
    return allowed ? element : <Navigate to="/" replace />;
  };

  if (!authChecked) {
    return <div style={{ minHeight: "100vh", background: "#f8f6fc" }} />;
  }

  return (
    <div style={{ backgroundColor: "#f8f6fc", minHeight: "100vh" }}>
      <Header key={isAuthenticated ? "authenticated" : "guest"} isAuthenticated={isAuthenticated} userRole={userRole} onLogout={handleLogout} />
      <div style={{ paddingTop: "70px" }}>
        <Routes>
          {/* Каталог и описание опубликованных курсов доступны без регистрации. */}
          <Route path="/" element={<CourseList key={isAuthenticated ? "authenticated" : "guest"} />} />
          <Route path="/course/:courseId" element={<CourseOverviewPage key={isAuthenticated ? "authenticated" : "guest"} userRole={userRole} />} />

          <Route path="/login" element={<Login onLoginSuccess={handleLoginSuccess} />} />
          <Route path="/register" element={<Login onLoginSuccess={handleLoginSuccess} />} />

          <Route path="/payment/:courseId" element={guard(<DemoPaymentPage />, userRole === "user")} />
          <Route path="/my-courses" element={guard(<MyCoursesPage />, userRole === "user")} />
          <Route path="/courses/:courseId" element={guard(<LessonPage />, ["teacher", "admin"].includes(userRole))} />
          <Route path="/courses/:courseId/lessons/:lessonId" element={guard(<LessonPage />, ["teacher", "admin"].includes(userRole))} />
          <Route path="/learn/:courseId" element={guard(<StudentCoursePage />, userRole === "user")} />
          <Route path="/learn/:courseId/chat" element={guard(<CourseDialogue />, userRole === "user")} />
          <Route path="/learn/:courseId/lessons/:lessonId" element={guard(<StudentLessonPage />, userRole === "user")} />
          <Route path="/courses/:courseId/lessons/new" element={guard(<LessonEditorPage />, ["teacher", "admin"].includes(userRole))} />
          <Route path="/courses/:courseId/lessons/:lessonId/edit" element={guard(<LessonEditorPage />, ["teacher", "admin"].includes(userRole))} />
          <Route path="/profile" element={guard(<Profile />)} />
          <Route path="/profile/security" element={guard(<ProfileSecurity />)} />
          <Route path="/profile/notifications" element={guard(<ProfileNotifications />)} />
          <Route path="/profile/certificates" element={guard(userRole === "admin" ? <Navigate to="/admin/certificates?tab=issued" replace /> : <ProfileCertificates />, ["user","admin"].includes(userRole))} />
          <Route path="/messages" element={guard(<MessagesPage />)} />
          <Route path="/messages/direct/:personId" element={guard(<CourseDialogue />, ["user","teacher","admin"].includes(userRole))} />
          <Route path="/messages/support" element={guard(<ProfileSupport />, userRole !== "admin")} />
          <Route path="/messages/support/:userId" element={guard(<AdminSupportPage />, userRole === "admin")} />
          <Route path="/profile/support" element={guard(<ProfileSupport />, userRole !== "admin")} />
          <Route path="/profile/subscriptions" element={guard(<ProfileSubscriptions />, userRole === "user")} />
          <Route path="/purchase-history" element={guard(<PurchaseHistoryPage />, userRole === "user")} />
          <Route path="/admin" element={guard(<AdminDashboard />, userRole === "admin")} />
          <Route path="/admin/certificates" element={guard(<AdminCertificatePage />, userRole === "admin")} />
          <Route path="/admin/users" element={guard(<AdminUsersPage />, userRole === "admin")} />
          <Route path="/admin/support" element={guard(<AdminSupportPage />, userRole === "admin")} />
          <Route path="/teacher" element={guard(<TeacherDashboard />, ["teacher", "admin"].includes(userRole))} />
          <Route path="/teacher/courses/:courseId/students" element={guard(<TeacherCourseStudents />, ["teacher", "admin"].includes(userRole))} />
          <Route path="/teacher/courses/:courseId/students/:studentId/chat" element={guard(<CourseDialogue />, ["teacher", "admin"].includes(userRole))} />
          <Route path="/teacher/courses/:courseId/tests" element={guard(<TeacherTestsPage />, ["teacher", "admin"].includes(userRole))} />
          <Route path="/teacher/courses/:courseId/edit" element={guard(<TeacherCourseEditor />, ["teacher", "admin"].includes(userRole))} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </div>
  );
}

export default function App() {
  return <BrowserRouter><AppContent /></BrowserRouter>;
}
