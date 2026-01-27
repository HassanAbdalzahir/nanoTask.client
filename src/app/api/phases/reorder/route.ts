import { NextRequest } from "next/server";
import { proxyToBackend } from "@/utils/apiProxy";

export async function PUT(req: NextRequest) {
  return proxyToBackend(req, "/api/v1/phases/reorder");
}
