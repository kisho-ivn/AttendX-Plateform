import { Router } from "express";
import * as c from "../controllers/publicController";
import { requireCheckin } from "../middleware/auth";
import { lookupLimiter, submitLimiter } from "../middleware/rateLimit";
import { validate } from "../middleware/validate";
import { lookupSchema, submitSchema } from "../validators/schemas";

export const publicRouter = Router();

publicRouter.get("/sessions/:token", lookupLimiter, c.getSessionByToken);
publicRouter.post("/checkin/lookup", lookupLimiter, validate(lookupSchema), c.lookup);
publicRouter.post("/checkin/confirm", lookupLimiter, validate(lookupSchema), c.confirm);
publicRouter.get("/checkin/team", requireCheckin, c.getTeam);
publicRouter.post("/checkin/submit", submitLimiter, requireCheckin, validate(submitSchema), c.submit);
publicRouter.post("/checkin/exit", c.exit);
