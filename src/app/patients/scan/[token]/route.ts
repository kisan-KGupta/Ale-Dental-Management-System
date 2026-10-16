import { requireAccess, AccessError } from "@/server/access/access";
import { resolvePatientQr } from "@/server/patients/summary";
import { errorResponse } from "@/server/http/errors";
export async function GET(request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  try {
    const access = await requireAccess(request.headers, "patients.read");
    const id = await resolvePatientQr(access, token);
    return new Response(null, { status: 303, headers: { Location: `/app/live-patients/${encodeURIComponent(id)}`, "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
  } catch (error) {
    if (error instanceof AccessError && error.status === 401) {
      const next = /^[a-f0-9]{64}$/.test(token) ? `?next=${encodeURIComponent(`/patients/scan/${token}`)}` : "";
      return new Response(null, { status: 303, headers: { Location: `/login${next}`, "Cache-Control": "private, no-store" } });
    }
    const response = errorResponse(error); response.headers.set("Cache-Control", "private, no-store"); return response;
  }
}
