import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const login = (email, password) =>
  api.post("/auth/login", { email, password });

export const registerUser = (email, password) =>
  api.post("/auth/register", { email, password });

export const fetchCourses = () => api.get("/courses");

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
