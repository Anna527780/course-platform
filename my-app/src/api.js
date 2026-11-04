import axios from "axios";

// Создаем экземпляр axios с базовым URL из .env
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
});

// Перехватчик запросов: автоматически добавляем JWT-токен в заголовки
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Функции для работы с API
export const login = (email, password) =>
  api.post("/auth/login", { email, password });

export const fetchCourses = () => api.get("/courses");

// Для создания и обновления курса добавляем заголовок multipart/form-data,
// чтобы сервер понимал, что мы передаем файл
export const addCourse = (formData) =>
  api.post("/courses", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });

export const updateCourse = (id, formData) =>
  api.put(`/courses/${id}`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });

export const deleteCourse = (id) => api.delete(`/courses/${id}`);

export default api;
