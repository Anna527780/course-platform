import { useState, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./Login";
import CourseList from "./CourseList";
import LessonPage, { LessonEditorPage } from "./LessonPage";
import Profile from "./Profile";
import ProfileSecurity from "./ProfileSecurity";
import ProfileSubscriptions from "./ProfileSubscriptions";
import ProfileNotifications from "./ProfileNotifications";
import ProfileCertificates from "./ProfileCertificates";
import ProfileSupport from "./ProfileSupport";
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
import AdminDashboard from "./AdminDashboard";
import { fetchProfile } from "./api";

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userRole, setUserRole] = useState("");

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (token) {
      setIsAuthenticated(true);
      fetchProfile().then((response) => setUserRole(response.data.user.role)).catch(() => setUserRole(""));
    }
  }, [isAuthenticated]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("userName");
    localStorage.removeItem("userEmail");
    setUserRole("");
    setIsAuthenticated(false);
  };

  return (
    <BrowserRouter>
      <div style={{ backgroundColor: "#f8f6fc", minHeight: "100vh" }}>
        <Header isAuthenticated={isAuthenticated} userRole={userRole} onLogout={handleLogout} />
        <div style={{ paddingTop: "70px" }}>
          {!isAuthenticated ? (
            <Login onLoginSuccess={() => setIsAuthenticated(true)} />
          ) : (
            <Routes>
              <Route path="/" element={<CourseList />} />
              <Route path="/course/:courseId" element={<CourseOverviewPage />} />
              <Route path="/payment/:courseId" element={<DemoPaymentPage />} />
              <Route path="/my-courses" element={!["teacher", "admin"].includes(userRole) ? <MyCoursesPage /> : <Navigate to="/" replace />} />
              <Route path="/courses/:courseId" element={<LessonPage />} />
              <Route path="/learn/:courseId" element={<StudentCoursePage />} />
              <Route path="/learn/:courseId/chat" element={userRole === "user" ? <CourseDialogue /> : <Navigate to="/" replace />} />
              <Route path="/learn/:courseId/lessons/:lessonId" element={<StudentLessonPage />} />
              <Route path="/courses/:courseId/lessons/new" element={<LessonEditorPage />} />
              <Route path="/courses/:courseId/lessons/:lessonId/edit" element={<LessonEditorPage />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/profile/security" element={<ProfileSecurity />} />
              <Route path="/profile/notifications" element={<ProfileNotifications />} />
              <Route path="/profile/certificates" element={userRole === "user" ? <ProfileCertificates /> : <Navigate to="/profile/security" replace />} />
              <Route path="/profile/support" element={userRole !== "admin" ? <ProfileSupport /> : <Navigate to="/admin/support" replace />} />
              <Route path="/profile/subscriptions" element={userRole === "user" ? <ProfileSubscriptions /> : <Navigate to="/profile/security" replace />} />
              <Route path="/purchase-history" element={!["teacher", "admin"].includes(userRole) ? <PurchaseHistoryPage /> : <Navigate to="/" replace />} />
              <Route path="/admin" element={userRole === "admin" ? <AdminDashboard /> : <Navigate to="/" replace />} />
              <Route path="/admin/users" element={userRole === "admin" ? <AdminUsersPage /> : <Navigate to="/" replace />} />
              <Route path="/admin/support" element={userRole === "admin" ? <AdminSupportPage /> : <Navigate to="/" replace />} />
              <Route path="/teacher" element={["teacher", "admin"].includes(userRole) ? <TeacherDashboard /> : <Navigate to="/" replace />} />
              <Route path="/teacher/courses/:courseId/students" element={["teacher", "admin"].includes(userRole) ? <TeacherCourseStudents /> : <Navigate to="/" replace />} />
              <Route path="/teacher/courses/:courseId/students/:studentId/chat" element={["teacher", "admin"].includes(userRole) ? <CourseDialogue /> : <Navigate to="/" replace />} />
              <Route path="/teacher/courses/:courseId/tests" element={["teacher", "admin"].includes(userRole) ? <TeacherTestsPage /> : <Navigate to="/" replace />} />
              <Route path="/teacher/courses/:courseId/edit" element={["teacher", "admin"].includes(userRole) ? <TeacherCourseEditor /> : <Navigate to="/" replace />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          )}
        </div>
      </div>
    </BrowserRouter>
  );
}

export default App;
