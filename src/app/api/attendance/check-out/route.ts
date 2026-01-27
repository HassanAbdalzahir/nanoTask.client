import { NextRequest } from "next/server";
import { proxyToBackend } from "@/utils/apiProxy";

export async function POST(req: NextRequest) {
  return proxyToBackend(req, "/api/v1/attendance/check-out");
}
