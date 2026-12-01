import { Router } from "express";
import * as c from "../controllers/adminController";
import { requireAdmin } from "../middleware/auth";
import { loginLimiter } from "../middleware/rateLimit";
import { validate } from "../middleware/validate";
import {
  createSessionSchema,
  createTeamSchema,
  createUserSchema,
  importSchema,
  loginSchema,
  memberInputSchema,
  overrideAttendanceSchema,
  teamListQuerySchema,
  updateMemberSchema,
  updateSessionSchema,
  updateTeamSchema,
} from "../validators/schemas";

export const adminRouter = Router();

const anyStaff = requireAdmin(); // ADMIN or VOLUNTEER
const adminOnly = requireAdmin("ADMIN");

// auth
adminRouter.post("/auth/login", loginLimiter, validate(loginSchema), c.login);
adminRouter.post("/auth/logout", c.logout);
adminRouter.get("/me", anyStaff, c.me);

// users (admin only)
adminRouter.get("/users", adminOnly, c.listUsers);
adminRouter.post("/users", adminOnly, validate(createUserSchema), c.createUser);
adminRouter.delete("/users/:id", adminOnly, c.deleteUser);

// dashboard
adminRouter.get("/dashboard", anyStaff, c.dashboard);

// teams (import routes before /teams/:id)
adminRouter.post("/teams/import", adminOnly, validate(importSchema), c.importPreview);
adminRouter.post("/teams/import/confirm", adminOnly, validate(importSchema), c.importConfirm);
adminRouter.get("/teams", anyStaff, validate(teamListQuerySchema, "query"), c.listTeams);
adminRouter.post("/teams", adminOnly, validate(createTeamSchema), c.createTeam);
adminRouter.get("/teams/:id", anyStaff, c.getTeam);
adminRouter.patch("/teams/:id", adminOnly, validate(updateTeamSchema), c.updateTeam);
adminRouter.delete("/teams/:id", adminOnly, c.deleteTeam);
adminRouter.post("/teams/:id/members", adminOnly, validate(memberInputSchema), c.addMember);
adminRouter.patch("/teams/:id/members/:memberId", adminOnly, validate(updateMemberSchema), c.updateMember);
adminRouter.delete("/teams/:id/members/:memberId", adminOnly, c.deleteMember);

// sessions
adminRouter.get("/sessions", anyStaff, c.listSessions);
adminRouter.post("/sessions", adminOnly, validate(createSessionSchema), c.createSession);
adminRouter.get("/sessions/:id", anyStaff, c.getSession);
adminRouter.patch("/sessions/:id", adminOnly, validate(updateSessionSchema), c.updateSession);
adminRouter.delete("/sessions/:id", adminOnly, c.deleteSession);
adminRouter.post("/sessions/:id/regenerate-token", adminOnly, c.regenerateToken);
adminRouter.get("/sessions/:id/qr.png", anyStaff, c.sessionQr);
adminRouter.get("/sessions/:id/attendance", anyStaff, c.sessionAttendance);
adminRouter.put(
  "/sessions/:id/teams/:teamId/attendance",
  anyStaff,
  validate(overrideAttendanceSchema),
  c.overrideAttendance,
);

// exports
adminRouter.get("/export/attendance.csv", anyStaff, c.exportAttendance);
adminRouter.get("/export/progress.csv", anyStaff, c.exportProgress);
