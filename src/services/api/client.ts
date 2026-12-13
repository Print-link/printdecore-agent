import axios, { type AxiosInstance } from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "https://api.printdecore.com/api";

export const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: { "Content-Type": "application/json" },
});

//

// Request interceptor - attach auth token
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("auth-token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

// Response interceptor - handle 401
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    // A 401 from the login endpoints means bad credentials, not an expired
    // session — let the login page show the error instead of reloading.
    const isLoginRequest = error.config?.url?.startsWith("/auth/login");
    if (error.response?.status === 401 && !isLoginRequest) {
      localStorage.removeItem("auth-token");
      window.location.href = "/login";
    }
    // The shop's plan doesn't allow this: say so once, wherever it happened
    const code = error.response?.data?.code;
    if (error.response?.status === 403 && (code === "PLAN_FEATURE_REQUIRED" || code === "PLAN_LIMIT_REACHED")) {
      window.dispatchEvent(
        new CustomEvent("plan-refused", { detail: { code, message: error.response.data.message } }),
      );
    }
    return Promise.reject(error);
  },
);
