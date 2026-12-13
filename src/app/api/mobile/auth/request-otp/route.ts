import { mobileErrorResponse, requestOtpSchema, requestPatientOtp } from "@/server/mobile/patient-auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const input = requestOtpSchema.parse(await request.json());
    const result = await requestPatientOtp(input);
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return mobileErrorResponse(error);
  }
}
