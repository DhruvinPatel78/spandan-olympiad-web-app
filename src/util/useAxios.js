import axios from "axios";

const instance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
});

instance.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers.Authorization = token;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

instance.interceptors.response.use(
  (res) => res,
  (err) => {
    const authPaths = ["/login", "/signup", "/forgot-password", "/register"];
    const isAuthRoute = authPaths.some((path) =>
      window.location.pathname.startsWith(path),
    );
    if (err.response?.status === 401 && !isAuthRoute) {
      localStorage.removeItem("user");
      localStorage.removeItem("token");
      window.location.href = "/login";
    }
    throw err;
  },
);

export default instance;
