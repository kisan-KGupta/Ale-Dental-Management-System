import { z } from "zod";
import { auth } from "@/server/auth/auth";
import { boundedBody } from "@/server/http/bounded-body";
import { errorResponse } from "@/server/http/errors";

const inputSchema = z.union([
  z.object({ email: z.email(), password: z.string().min(1).max(128) }),
  z.object({ challenge: z.string().max(512).regex(/^[A-Za-z0-9._%+=/-]+$/), code: z.string().trim().min(1).max(40), backup: z.boolean() }),
]);

// Native clients keep a signed challenge in memory until the second step.
// Supply only the cookie for this attempt, independent of the phone's cookie jar.
export async function POST(request: Request) {
  try {
    const input = inputSchema.parse(JSON.parse(await (await boundedBody(request, 4096)).text()));
    const origin = new URL(process.env.BETTER_AUTH_URL || request.url).origin;
    const cookieName = (origin.startsWith("https:") ? "__Secure-" : "") + "better-auth.two_factor";
    const respond = (data: object, status = 200) =>
      Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
    async function call(path: string, body: object, cookie?: string) {
      const headers = new Headers({ "Content-Type": "application/json", origin });
      for (const key of ["user-agent", "x-forwarded-for", "x-real-ip"]) {
        const value = request.headers.get(key);
        if (value) headers.set(key, value);
      }
      if (cookie) headers.set("cookie", cookie);
      return auth.handler(new Request(origin + "/api/auth/" + path, {
        method: "POST", headers, body: JSON.stringify(body),
      }));
    }
    if ("email" in input) {
      const login = await call("sign-in/email", input);
      if (!login.ok) return respond({ error: "Sign-in failed. Check your credentials or try again later." }, login.status);
      const result = await login.json();
      if (result.twoFactorRedirect) {
        const cookie = login.headers.getSetCookie().find(value => value.startsWith(cookieName + "="));
        if (!cookie) return respond({ error: "Restart sign-in." }, 401);
        return respond({ challenge: cookie.split(";")[0].slice(cookieName.length + 1) });
      }
      if (!result.token || result.user?.twoFactorEnabled) return respond({ error: "Restart sign-in." }, 401);
      const sessionCookie = login.headers.getSetCookie().map(value => value.split(";")[0]).join("; ");
      const setup = await call("two-factor/enable", { password: input.password }, sessionCookie);
      if (!setup.ok) return respond({ error: "Could not start authenticator setup." }, setup.status);
      const { totpURI, backupCodes } = await setup.json();
      return respond({ setup: { key: new URL(totpURI).searchParams.get("secret"), backupCodes }, challenge: "setup." + result.token });
    }
    const enrolling = input.challenge.startsWith("setup.");
    if (enrolling && input.backup) return respond({ error: "Enter the authenticator code." }, 400);
    const cookie = enrolling ? undefined : cookieName + "=" + input.challenge;
    const response = enrolling
      ? await auth.handler(new Request(origin + "/api/auth/two-factor/verify-totp", {
          method: "POST", headers: { "Content-Type": "application/json", authorization: "Bearer " + input.challenge.slice(6) },
          body: JSON.stringify({ code: input.code }),
        }))
      : await call(input.backup ? "two-factor/verify-backup-code" : "two-factor/verify-totp", { code: input.code }, cookie);
    if (!response.ok) return respond({ error: "Check your code or restart sign-in." }, response.status);
    const verified = await response.json();
    const token = response.headers.get("set-auth-token") || verified.token;
    const session = await auth.api.getSession({ headers: new Headers({ authorization: "Bearer " + token }) });
    if (!session?.session.verifiedFactor || !session.user.twoFactorEnabled) return respond({ error: "Setup completed. Sign in again." }, 401);
    return respond({ token, user: { id: session.user.id, name: session.user.name, email: session.user.email } });
  } catch (error) { return errorResponse(error); }
}
