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
  const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:4000";
  const url = `${backendUrl}${endpoint}`;
  
  try {
    // Collect all necessary headers
    const headers: Record<string, string> = {};
    
    // Forward cookie header for session management
    const cookieHeader = req.headers.get("cookie");
    if (cookieHeader) {
      headers["cookie"] = cookieHeader;
    }
    
    // Forward authorization header for JWT tokens
    const authHeader = req.headers.get("authorization");
    if (authHeader) {
      headers["authorization"] = authHeader;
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
    
    // Forward Set-Cookie headers from backend to frontend
    const setCookieHeader = res.headers.get("set-cookie");
    if (setCookieHeader) {
      response.headers.set("set-cookie", setCookieHeader);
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

