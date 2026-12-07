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

const isPublicPath = (pathname) => {
  if (pathname === "/" || pathname === "") return true;
  // Public match details: /events/:id (but not /events, /events/new, /events/:id/edit)
  if (/^\/events\/[^/]+$/.test(pathname)) return true;
  return false;
};

instance.interceptors.response.use(
  (res) => res,
  (err) => {
    const authPaths = ["/login", "/forgot-password"];
    const pathname = window.location.pathname;
    const isAuthRoute = authPaths.some((path) => pathname.startsWith(path));
    const stayOnPublic = isPublicPath(pathname);
    if (err.response?.status === 401 && !isAuthRoute) {
      localStorage.removeItem("user");
      localStorage.removeItem("token");
      if (!stayOnPublic) {
        window.location.href = "/login";
      }
    }
    throw err;
  },
);

export default instance;
