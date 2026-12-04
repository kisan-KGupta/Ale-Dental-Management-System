import { errorResponse } from "@/server/http/errors";
import { NextResponse } from "next/server";
import { listPublicNotices } from "@/server/notices/notice-store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const branchId = searchParams.get("branchId") || undefined;

    const data = await listPublicNotices(branchId);
    return NextResponse.json(data);
  } catch (error) {
    return errorResponse(error);
  }
}
