/**
 * Authenticated fetch helper that handles token refresh automatically
 * Similar to axios interceptors but for native fetch API
 */

const getCookie = (name: string): string | null => {
  if (typeof document === "undefined") return null;
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) {
    return parts.pop()?.split(";").shift() || null;
  }
  return null;
};

interface AuthenticatedFetchOptions extends RequestInit {
  retryOn401?: boolean;
}

let isRefreshing = false;
let refreshPromise: Promise<string | null> | null = null;

/**
 * Attempts to refresh the access token
 * Returns the new access token or null if refresh failed
 */
async function refreshAccessToken(): Promise<string | null> {
  // If already refreshing, wait for that promise
  if (isRefreshing && refreshPromise) {
    return refreshPromise;
  }

  isRefreshing = true;
  refreshPromise = (async () => {
    try {
      const refreshToken = localStorage.getItem("refreshToken");
      const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3100/api/v1";
      const refreshUrl = `${apiBaseUrl}/auth/refresh-token`;

      const response = await fetch(refreshUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: refreshToken ? JSON.stringify({ refreshToken }) : JSON.stringify({}),
      });

      if (!response.ok) {
        throw new Error("Token refresh failed");
      }

      const data = await response.json();
      const { accessToken, refreshToken: newRefreshToken } = data.data || data;

      // Store tokens if provided
      if (accessToken) {
        localStorage.setItem("accessToken", accessToken);
      }
      if (newRefreshToken) {
        localStorage.setItem("refreshToken", newRefreshToken);
      }

      // Note: Auth store will be updated via localStorage persistence
      // The store reads from localStorage, so updating localStorage is sufficient

      return accessToken || null;
    } catch (error) {
      console.error("Token refresh failed:", error);
      // Clear tokens and redirect to login
      localStorage.removeItem("accessToken");
      localStorage.removeItem("refreshToken");
      localStorage.removeItem("user");
      
      // Store current path for redirect after login
      const currentPath = window.location.pathname + window.location.search;
      if (currentPath !== "/login") {
        sessionStorage.setItem("returnUrl", currentPath);
      }
      
      window.location.href = "/login";
      return null;
    } finally {
      isRefreshing = false;
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

/**
 * Authenticated fetch wrapper that handles token refresh
 * @param url - The URL to fetch
 * @param options - Fetch options (same as native fetch)
 * @returns Promise<Response>
 */
export async function authenticatedFetch(
  url: string,
  options: AuthenticatedFetchOptions = {}
): Promise<Response> {
  const { retryOn401 = true, ...fetchOptions } = options;

  // Get tokens
  const accessToken = localStorage.getItem("accessToken");
  const csrfToken = getCookie("csrf-token");

  // Prepare headers
  // If body is FormData, don't set Content-Type (browser will set it with boundary)
  const isFormData = fetchOptions.body instanceof FormData;
  const headers = new Headers(fetchOptions.headers);
  
  // Only set Content-Type if not FormData and not already set
  if (!isFormData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  
  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }
  
  if (csrfToken) {
    headers.set("X-CSRF-Token", csrfToken);
  }

  // Make the request
  let response = await fetch(url, {
    ...fetchOptions,
    headers,
    credentials: "include",
  });

  // Handle 401 Unauthorized
  if (response.status === 401 && retryOn401) {
    // Try to refresh token
    const newAccessToken = await refreshAccessToken();

    if (newAccessToken) {
      // Retry the original request with new token
      const retryIsFormData = fetchOptions.body instanceof FormData;
      const retryHeaders = new Headers(fetchOptions.headers);
      
      // Only set Content-Type if not FormData and not already set
      if (!retryIsFormData && !retryHeaders.has("Content-Type")) {
        retryHeaders.set("Content-Type", "application/json");
      }
      
      retryHeaders.set("Authorization", `Bearer ${newAccessToken}`);
      
      const retryCsrfToken = getCookie("csrf-token");
      if (retryCsrfToken) {
        retryHeaders.set("X-CSRF-Token", retryCsrfToken);
      }

      response = await fetch(url, {
        ...fetchOptions,
        headers: retryHeaders,
        credentials: "include",
      });
    } else {
      // Refresh failed, user will be redirected to login
      throw new Error("Authentication failed. Please log in again.");
    }
  }

  return response;
}

