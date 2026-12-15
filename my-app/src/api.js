import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "https://course-platform-backend-k3j8.onrender.com/api",
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export const login = (email, password) =>
  api.post("/auth/login", { email, password });

export const registerUser = (email, password, role) =>
  api.post("/auth/register", { email, password, role });

export const fetchProfile = () => api.get("/auth/profile");

export const fetchCourses = () => api.get("/courses");

export const addCourse = (formData) =>
  api.post("/courses", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });

export const updateCourse = (id, formData) =>
  api.put(`/courses/${id}`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });

export const deleteCourse = (id, reason) =>
  api.delete(`/courses/${id}`, { data: { reason } });

export const fetchLessons = (courseId) =>
  api.get(`/courses/${courseId}/lessons`);

export const createLesson = (courseId, formData) =>
  api.post(`/courses/${courseId}/lessons`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });

export const updateLesson = (courseId, lessonId, formData) =>
  api.put(`/courses/${courseId}/lessons/${lessonId}`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });

export const deleteLesson = (courseId, lessonId, reason) =>
  api.delete(`/courses/${courseId}/lessons/${lessonId}`, { data: { reason } });

export default api;
