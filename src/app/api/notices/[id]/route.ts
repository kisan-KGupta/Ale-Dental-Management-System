import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { requireAccess, AccessError } from "@/server/access/access";
import {
  updateNotice,
  deleteNotice,
} from "@/server/notices/notice-store";
import { noticeFormSchema } from "@/data/contracts/notices";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const access = await requireAccess(await headers(), ["settings.manage"]);
    const { id } = await params;

    const body = await request.json();
    const parsed = noticeFormSchema.partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const updated = await updateNotice(access, id, parsed.data);
    return NextResponse.json({ notice: updated });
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

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const access = await requireAccess(await headers(), ["settings.manage"]);
    const { id } = await params;

    const res = await deleteNotice(access, id);
    return NextResponse.json(res);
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
