import { NextRequest } from "next/server";
import { proxyToBackend } from "@/utils/apiProxy";

// Proxy to backend for fetching a single form by ID
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  return proxyToBackend(req, `/api/v1/forms/${id}`);
}
