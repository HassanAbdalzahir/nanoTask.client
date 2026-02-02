import { NextRequest, NextResponse } from "next/server";

/**
 * Helper function to proxy requests to the backend API
 * Forwards all necessary headers including cookies, authorization, and CSRF tokens
 */
export async function proxyToBackend(
  req: NextRequest,
  endpoint: string,
  options?: {
    method?: string;
    body?: unknown;
    contentType?: string;
  }
): Promise<NextResponse> {
  // Use server-side environment variable (not NEXT_PUBLIC_)
  // In Docker, use the service name; in local dev, use localhost
  // BACKEND_URL is set in docker-compose.yml for server-side API routes
  const backendUrl = 
    process.env.BACKEND_URL || // Server-side env var (for Docker/server)
    process.env.NEXT_PUBLIC_BACKEND_URL || // Fallback to client-side
    (typeof process !== 'undefined' && process.env.NODE_ENV === 'production' 
      ? 'http://backend:3100' // Docker service name (fallback)
      : 'http://localhost:4000'); // Local development (correct port - backend runs on 4000)
  const url = `${backendUrl}${endpoint}`;
  
  // Log for debugging in development
  if (process.env.NODE_ENV === 'development') {
    console.log(`[apiProxy] Proxying ${req.method} ${endpoint} to ${url}`);
  }
  
  try {
    // Collect all necessary headers
    const headers: Record<string, string> = {};
    
    // Forward cookie header for session management
    const cookieHeader = req.headers.get("cookie");
    if (cookieHeader) {
      headers["cookie"] = cookieHeader;
      // Log cookie presence for debugging (masked)
      if (process.env.NODE_ENV === 'development') {
        const cookieCount = cookieHeader.split(';').length;
        console.log(`[apiProxy] Forwarding ${cookieCount} cookie(s)`);
      }
    } else {
      // Log missing cookies for debugging
      if (process.env.NODE_ENV === 'development') {
        console.log(`[apiProxy] WARNING: No cookies in request`);
      }
    }
    
    // Forward authorization header for JWT tokens
    const authHeader = req.headers.get("authorization");
    if (authHeader) {
      headers["authorization"] = authHeader;
      // Log auth header presence (masked)
      if (process.env.NODE_ENV === 'development') {
        const tokenPreview = authHeader.length > 20 ? `${authHeader.substring(0, 20)}...` : authHeader;
        console.log(`[apiProxy] Forwarding Authorization header: ${tokenPreview}`);
      }
    } else {
      // Log missing auth header for debugging
      if (process.env.NODE_ENV === 'development') {
        console.log(`[apiProxy] WARNING: No Authorization header in request`);
      }
    }
    
    // Forward CSRF token for security
    const csrfToken = req.headers.get("x-csrf-token");
    if (csrfToken) {
      headers["x-csrf-token"] = csrfToken;
    }
    
    // Get content type for body handling
    const contentType = options?.contentType || req.headers.get("content-type") || "application/json";
    
    // Prepare fetch options
    const fetchOptions: RequestInit = {
      method: options?.method || req.method,
      headers,
      credentials: "include", // Important for cookies
    };
    
    // Handle request body - need to read it first in Next.js App Router
    let requestBody: string | FormData | ReadableStream | undefined = undefined;
    
    if (options?.body !== undefined) {
      // If body is provided in options, use it directly
      if (typeof options.body === 'string') {
        requestBody = options.body;
      } else if (options.body instanceof FormData) {
        requestBody = options.body;
      } else {
        requestBody = JSON.stringify(options.body);
      }
    } else if (req.method === "POST" || req.method === "PUT" || req.method === "PATCH" || req.method === "DELETE") {
      // Read the body from the request
      try {
        if (contentType.includes("multipart/form-data")) {
          // For multipart, use formData() to preserve the FormData structure
          const formData = await req.formData();
          requestBody = formData;
          // Don't set Content-Type for multipart - fetch will set it with boundary
          delete headers["Content-Type"];
        } else if (contentType.includes("application/json")) {
          // For JSON, read and stringify
          const body = await req.json();
          requestBody = JSON.stringify(body);
          headers["Content-Type"] = "application/json";
        } else if (contentType.includes("text/")) {
          // For text, read as text
          requestBody = await req.text();
          headers["Content-Type"] = contentType;
        } else {
          // For other types, try to read as text
          requestBody = await req.text();
          if (contentType && !contentType.startsWith("multipart")) {
            headers["Content-Type"] = contentType;
          }
        }
      } catch (error) {
        console.error("Error reading request body:", error);
        // If body reading fails, continue without body
        requestBody = undefined;
      }
    }
    
    // Only add body if we have one
    if (requestBody !== undefined) {
      fetchOptions.body = requestBody;
    }
    
    // Make the request
    const res = await fetch(url, fetchOptions);
    
    // Parse response
    const text = await res.text();
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
    
    // Create response with proper headers
    const response = NextResponse.json(data, { status: res.status });
    
    // Forward ALL Set-Cookie headers from backend to frontend
    // Backend may set multiple cookies (accessToken, refreshToken, csrf-token)
    try {
      // getSetCookie() is available in Node.js 18+
      const setCookieHeaders = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
      if (setCookieHeaders && setCookieHeaders.length > 0) {
        // Next.js requires Set-Cookie headers to be set individually
        setCookieHeaders.forEach((cookie) => {
          response.headers.append("set-cookie", cookie);
        });
        // Log for debugging
        if (process.env.NODE_ENV === 'development') {
          console.log(`[apiProxy] Forwarding ${setCookieHeaders.length} Set-Cookie header(s)`);
        }
      }
    } catch (error) {
      // Fallback: try to get single Set-Cookie header (older Node.js versions)
      const setCookieHeader = res.headers.get("set-cookie");
      if (setCookieHeader) {
        response.headers.set("set-cookie", setCookieHeader);
      }
      console.warn("[apiProxy] Could not get all Set-Cookie headers, using fallback:", error);
    }
    
    // Forward CSRF token header
    const csrfResponseHeader = res.headers.get("x-csrf-token");
    if (csrfResponseHeader) {
      response.headers.set("x-csrf-token", csrfResponseHeader);
    }
    
    return response;
  } catch (error) {
    console.error("Error proxying to backend:", error);
    return NextResponse.json(
      { error: "Error connecting to backend", details: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}

