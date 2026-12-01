import crypto from "crypto";

/** URL-safe random token, 32 chars. */
export function generateSessionToken(): string {
  return crypto.randomBytes(24).toString("base64url");
}
