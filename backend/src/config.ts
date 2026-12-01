import "dotenv/config";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

export const config = {
  port: Number(process.env.PORT ?? 5000),
  isProd: process.env.NODE_ENV === "production",
  jwtSecret: required("JWT_SECRET"),
  checkinSecret: required("CHECKIN_COOKIE_SECRET"),
  frontendUrl: process.env.FRONTEND_URL ?? "http://localhost:3000",
  publicAppUrl: process.env.PUBLIC_APP_URL ?? process.env.FRONTEND_URL ?? "http://localhost:3000",
  lookupRateLimit: Number(process.env.LOOKUP_RATE_LIMIT ?? 20),
  submitRateLimit: Number(process.env.SUBMIT_RATE_LIMIT ?? 20),
};
