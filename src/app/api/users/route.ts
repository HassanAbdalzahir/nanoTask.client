import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  // Use server-side environment variable (for Docker) or fallback
  const backendUrl = 
    process.env.BACKEND_URL || 
    process.env.NEXT_PUBLIC_BACKEND_URL || 
    (process.env.NODE_ENV === 'production' ? 'https://nanotask-api.naroxima.com' : 'http://localhost:3100');
  try {
    const res = await fetch(`${backendUrl}/api/v1/users`, {
      headers: {
        "Content-Type": "application/json",
        ...(req.headers.get("cookie") ? { cookie: req.headers.get("cookie")! } : {}),
        ...(req.headers.get("authorization") ? { authorization: req.headers.get("authorization")! } : {}),
      },
      credentials: "include",
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ error: "Error connecting to backend" }, { status: 500 });
  }
}
