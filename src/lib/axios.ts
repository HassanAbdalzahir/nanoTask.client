import axios from "axios";
import { ChangePasswordRequest } from "../types/user";

// Helper function to clear auth state when user is deleted
const clearAuthState = () => {
  if (typeof window === "undefined") return;
  
  // Clear localStorage
  localStorage.removeItem("accessToken");
  localStorage.removeItem("refreshToken");
  localStorage.removeItem("user");
  sessionStorage.removeItem("returnUrl");
  
  // Clear auth store if available (will be imported when needed)
  try {
    // Use dynamic import to avoid SSR issues
    import("../store/authStore").then((module) => {
      module.useAuthStore.getState().logout();
    }).catch(() => {
      // Ignore if store not available
    });
  } catch {
    // Ignore if import fails
  }
};

// Flag to prevent multiple simultaneous redirects
let isRedirecting = false;
// Flag to prevent multiple simultaneous refresh attempts
let isRefreshing = false;
// Queue for failed requests that need to be retried after token refresh
interface QueuedRequest {
  resolve: (value?: unknown) => void;
  reject: (reason?: unknown) => void;
  config: { headers: { Authorization?: string } };
}

let failedQueue: QueuedRequest[] = [];

// Helper function to process queued requests after token refresh
const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.config.headers.Authorization = `Bearer ${token}`;
      instance(prom.config)
        .then(prom.resolve)
        .catch(prom.reject);
    }
  });
  
  failedQueue = [];
};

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

// Response interceptor to handle token refresh silently
instance.interceptors.response.use(
  (response) => {
    // Note: CSRF cookie is automatically set by backend via Set-Cookie header
    // No need to manually set it here to avoid SameSite conflicts
    return response;
  },
  async (error) => {
    const originalRequest = error.config;
    const errorMessage = error.response?.data?.message || "";
    const isUserNotFound = errorMessage.toLowerCase().includes("user not found");

    // If user is not found (deleted), immediately clear auth state and redirect
    if (error.response?.status === 401 && isUserNotFound) {
      // Clear auth state immediately
      clearAuthState();

      // Clear any pending refresh attempts
      isRefreshing = false;
      failedQueue = [];
      isRedirecting = false;

      if (typeof window !== "undefined") {
        const currentPath = window.location.pathname;
        
        // Don't redirect if already on login/register/landing page
        if (currentPath !== "/login" && currentPath !== "/register" && currentPath !== "/") {
          window.location.href = "/login";
        }
      }
      
      return Promise.reject(error);
    }

    // Handle 401 errors with silent token refresh (but not for user not found)
    if (error.response?.status === 401 && !originalRequest._retry && !isUserNotFound) {
      // Don't retry refresh token endpoint if it fails
      if (originalRequest.url?.includes("/auth/refresh-token")) {
        // Clear auth state if refresh token endpoint fails
        clearAuthState();
        return Promise.reject(error);
      }

      // If refresh is already in progress, queue this request
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject, config: originalRequest });
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        // Try to refresh token silently using cookie (preferred) or localStorage (fallback)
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
        // Note: Auth store will pick up the new token from localStorage on next read
        if (accessToken) {
          localStorage.setItem("accessToken", accessToken);
        }
        if (newRefreshToken) {
          localStorage.setItem("refreshToken", newRefreshToken);
        }

        // Update authorization header for original request
        if (accessToken) {
          originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        }
        
        // Process queued requests with new token
        processQueue(null, accessToken);
        
        // Retry original request
        isRefreshing = false;
        return instance(originalRequest);
      } catch (refreshError: unknown) {
        // Refresh token failed - check if user was deleted
        const refreshErrorMessage = (refreshError as { response?: { data?: { message?: string } } })?.response?.data?.message || "";
        const refreshIsUserNotFound = refreshErrorMessage.toLowerCase().includes("user not found");

        // Clear auth state if user not found or refresh failed
        clearAuthState();

        // Refresh token failed - only redirect if not already redirecting
        isRefreshing = false;
        processQueue(refreshError, null);
        
        // Only redirect if not already redirecting and not on login/register pages
        if (isRedirecting) {
          return Promise.reject(error);
        }
        
        if (typeof window !== "undefined") {
          const currentPath = window.location.pathname;
          
          // Don't redirect if already on login/register/landing page
          if (currentPath === "/login" || currentPath === "/register" || currentPath === "/") {
            return Promise.reject(error);
          }
          
          isRedirecting = true;
          
          // Store current path for redirect after login (unless user was deleted)
          if (!refreshIsUserNotFound) {
            sessionStorage.setItem("returnUrl", currentPath + window.location.search);
          } else {
            sessionStorage.removeItem("returnUrl");
          }
          
          // Use client-side navigation instead of full page reload
          // Check if we're in a Next.js environment
          if (typeof window !== "undefined" && window.location) {
            // Use a small delay to allow any ongoing requests to complete
            setTimeout(() => {
              // Only redirect if still not authenticated
              if (!localStorage.getItem("accessToken")) {
                window.location.href = "/login";
              } else {
                isRedirecting = false;
              }
            }, 100);
          }
        }
        
        return Promise.reject(error);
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
