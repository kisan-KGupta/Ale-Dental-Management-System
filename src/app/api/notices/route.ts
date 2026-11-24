import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { requireAccess, AccessError } from "@/server/access/access";
import {
  listAdminNotices,
  createNotice,
} from "@/server/notices/notice-store";
import { noticeFormSchema } from "@/data/contracts/notices";

export async function GET(request: Request) {
  try {
    const access = await requireAccess(await headers(), [
      "settings.manage",
      "staff.manage",
    ]);

    const { searchParams } = new URL(request.url);
    const branchId = searchParams.get("branchId") || undefined;

    const notices = await listAdminNotices(access, branchId);
    return NextResponse.json({ notices });
  } catch (error) {
    if (error instanceof AccessError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal Server Error" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const access = await requireAccess(await headers(), ["settings.manage"]);

    const body = await request.json();
    const parsed = noticeFormSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const notice = await createNotice(access, parsed.data);
    return NextResponse.json({ notice }, { status: 201 });
  } catch (error) {
    if (error instanceof AccessError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal Server Error" },
      { status: 500 }
    );
  }
}
