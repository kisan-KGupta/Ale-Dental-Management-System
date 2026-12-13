import { z } from "zod";
import { auth } from "@/server/auth/auth";
import { boundedBody } from "@/server/http/bounded-body";
import { errorResponse } from "@/server/http/errors";

const schema = z.object({ email: z.email(), password: z.string().min(1).max(128) });

export async function POST(request: Request) {
  try {
    const input = schema.parse(JSON.parse(await (await boundedBody(request, 4096)).text()));
    const origin = new URL(process.env.BETTER_AUTH_URL || request.url).origin;
    const headers = new Headers({ "Content-Type": "application/json", origin });
    for (const key of ["user-agent", "x-forwarded-for", "x-real-ip"]) {
      const value = request.headers.get(key);
      if (value) headers.set(key, value);
    }
    const response = await auth.handler(new Request(origin + "/api/auth/sign-in/email", {
      method: "POST", headers, body: JSON.stringify(input),
    }));
    const data = await response.json();
    if (!response.ok) return Response.json({ error: "Check your email and password or try again later." }, {
      status: response.status, headers: { "Cache-Control": "no-store" },
    });
    return Response.json({ token: response.headers.get("set-auth-token") || data.token,
      user: { id: data.user.id, name: data.user.name, email: data.user.email },
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}
