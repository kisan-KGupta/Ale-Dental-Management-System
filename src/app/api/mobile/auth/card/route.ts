import { boundedBody } from "@/server/http/bounded-body";
import { cardLoginSchema } from "@/server/mobile/card-access";
import { loginPatientCard, mobileErrorResponse } from "@/server/mobile/patient-auth";

export async function POST(request: Request) {
  try {
    const input = cardLoginSchema.parse(JSON.parse(await (await boundedBody(request, 2048)).text()));
    return Response.json(await loginPatientCard(input), { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return mobileErrorResponse(error); }
}
