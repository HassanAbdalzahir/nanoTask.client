import { NextRequest } from "next/server";
import { proxyToBackend } from "@/utils/apiProxy";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  const { userId } = await params;
  return proxyToBackend(req, `/api/v1/users/${userId}`);
}

