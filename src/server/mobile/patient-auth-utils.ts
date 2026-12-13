import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

export class MobileAuthError extends Error {
  constructor(
    public readonly status: 400 | 401 | 403 | 404 | 429 | 503,
    message: string
  ) {
    super(message);
  }
}

export function getSecret(): string {
  const secret = process.env.MOBILE_AUTH_SECRET || process.env.BETTER_AUTH_SECRET;
  if (secret && secret.length >= 32) return secret;
  if (process.env.NODE_ENV === "production") throw new MobileAuthError(503, "Patient sign-in is unavailable.");
  return "ale-dental-dev-mobile-secret-change-in-production";
}

function base64UrlEncode(input: string): string {
  return Buffer.from(input, "utf8").toString("base64url");
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, "base64url").toString("utf8");
}

function signPayload(encoded: string): string {
  return createHmac("sha256", getSecret()).update(encoded).digest("base64url");
}

export function signToken(payload: object): string {
  const encoded = base64UrlEncode(JSON.stringify(payload));
  const sig = signPayload(encoded);
  return `${encoded}.${sig}`;
}

export function verifySignedToken<T>(token: string): T {
  const parts = token.split(".");
  if (parts.length !== 2) {
    throw new MobileAuthError(401, "Invalid mobile session token.");
  }
  const [encoded, sig] = parts;
  const expectedSig = signPayload(encoded);
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    throw new MobileAuthError(401, "Invalid mobile session signature.");
  }
  try {
    return JSON.parse(base64UrlDecode(encoded)) as T;
  } catch {
    throw new MobileAuthError(401, "Malformed mobile session token.");
  }
}

export function hashOtp(otp: string, salt: string): string {
  return createHmac("sha256", getSecret()).update(`${salt}:${otp}`).digest("hex");
}

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("977") && digits.length >= 13) {
    return digits.slice(3);
  }
  return digits;
}

export function maskPhone(phone: string): string {
  const digits = normalizePhone(phone);
  if (digits.length < 6) return "******";
  return `${digits.slice(0, 3)}****${digits.slice(-3)}`;
}

export const requestOtpSchema = z.object({
  identifierType: z.enum(["phone", "cardId"]),
  identifier: z.string().trim().min(3, "Enter a valid phone number or Card ID.").max(64),
});

export const verifyOtpSchema = z.object({
  challengeToken: z.uuid(),
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit OTP code."),
  selectedPatientId: z.string().trim().optional(),
});

export const selectProfileSchema = z.object({
  patientId: z.string().trim().min(1),
});
