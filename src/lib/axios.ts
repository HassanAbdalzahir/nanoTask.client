import axios from "axios";
import { ChangePasswordRequest } from "../types/user";

const instance = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3100/api/v1",
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true, // Important for cookie-based auth
});

// Helper function to get cookie value
const getCookie = (name: string): string | null => {
  if (typeof document === "undefined") return null;
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) {
    return parts.pop()?.split(";").shift() || null;
  }
  return null;
};

// Request interceptor to add JWT token and CSRF token
instance.interceptors.request.use(
  (config) => {
    // Add JWT token from localStorage
    const token = localStorage.getItem("accessToken");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // Add CSRF token from cookie (required for POST/PUT/DELETE)
    const csrfToken = getCookie("csrf-token");
    if (csrfToken) {
      config.headers["X-CSRF-Token"] = csrfToken;
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle token refresh
instance.interceptors.response.use(
  (response) => {
    // Note: CSRF cookie is automatically set by backend via Set-Cookie header
    // No need to manually set it here to avoid SameSite conflicts
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        // Try to refresh token using cookie (preferred) or localStorage (fallback)
        const refreshToken = localStorage.getItem("refreshToken");
        const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3100/api/v1";
        const refreshUrl = `${apiBaseUrl}/auth/refresh-token`;
        
        // Try with refresh token from localStorage or cookie
        const response = await axios.post(
          refreshUrl,
          refreshToken ? { refreshToken } : {},
          { withCredentials: true }
        );

        const { accessToken, refreshToken: newRefreshToken } = response.data.data;
        
        // Store tokens if provided (for backward compatibility during migration)
        if (accessToken) {
          localStorage.setItem("accessToken", accessToken);
        }
        if (newRefreshToken) {
          localStorage.setItem("refreshToken", newRefreshToken);
        }

        // Update authorization header
        if (accessToken) {
          originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        }
        
        return instance(originalRequest);
      } catch {
        // Refresh token failed, redirect to login
        localStorage.removeItem("accessToken");
        localStorage.removeItem("refreshToken");
        localStorage.removeItem("user");
        window.location.href = "/login";
      }
    }

    return Promise.reject(error);
  }
);

export default instance;

// API functions
export const changePassword = async (data: ChangePasswordRequest) => {
  const response = await instance.post("/users/change-password", data);
  return response.data;
};
