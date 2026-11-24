import { requireAccess } from "@/server/access/access";
import { errorResponse } from "@/server/http/errors";
import { loadSystemSettings, saveSystemSettings } from "@/server/settings/settings";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const access = await requireAccess(request.headers, "settings.manage");
    const settings = await loadSystemSettings();
    return Response.json({ settings }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const access = await requireAccess(request.headers, "settings.manage");
    const body = await request.json();
    const settings = await saveSystemSettings(access, body);
    return Response.json({ ok: true, settings, message: "System settings saved successfully." });
  } catch (error) {
    return errorResponse(error);
  }
}
