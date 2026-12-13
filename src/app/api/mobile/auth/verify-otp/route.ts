import { mobileErrorResponse, verifyOtpSchema, verifyPatientOtp } from "@/server/mobile/patient-auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const input = verifyOtpSchema.parse(await request.json());
    const result = await verifyPatientOtp(input);
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return mobileErrorResponse(error);
  }
}
