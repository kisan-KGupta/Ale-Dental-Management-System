import { boundedBody } from "@/server/http/bounded-body";
import { setStaffPassword, setPasswordSchema } from "@/server/auth/staff-setup";
import { errorResponse } from "@/server/http/errors";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const input = setPasswordSchema.parse(JSON.parse(await (await boundedBody(request, 4096)).text()));
    await setStaffPassword(input);
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}
