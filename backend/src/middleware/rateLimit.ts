import rateLimit from "express-rate-limit";
import { config } from "../config";

const message = (text: string) => ({ success: false, error: { code: "RATE_LIMITED", message: text } });

export const lookupLimiter = rateLimit({
  windowMs: 60_000,
  limit: config.lookupRateLimit,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: message("Too many attempts. Please wait a minute and try again."),
});

export const submitLimiter = rateLimit({
  windowMs: 60_000,
  limit: config.submitRateLimit,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: message("Too many submissions. Please wait a minute and try again."),
});

export const loginLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 5,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: message("Too many login attempts. Try again in 15 minutes."),
});
