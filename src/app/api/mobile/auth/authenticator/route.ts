export async function POST() {
  return Response.json({ error: "Authenticator sign-in is disabled. Use your card ID and SMS code." }, { status: 410, headers: { "Cache-Control": "no-store" } });
}
