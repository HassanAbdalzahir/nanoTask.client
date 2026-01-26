import { NextRequest } from "next/server";
import { proxyToBackend } from "@/utils/apiProxy";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  return proxyToBackend(req, `/api/v1/forms/${id}/schedule`);
}

