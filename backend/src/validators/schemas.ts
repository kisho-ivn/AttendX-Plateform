import { z } from "zod";
import { normalizePhone } from "../utils/phone";

export const STAGES = ["IDEA", "DESIGN", "DEVELOPMENT", "TESTING", "COMPLETED"] as const;

const trimmed = (max: number) => z.string().trim().max(max);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v ? v : null));

const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .nullish()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || /^https?:\/\/[^\s]+$/i.test(v), "Must be a valid http(s) URL");

export const phoneSchema = z
  .string()
  .trim()
  .min(1, "Phone number is required")
  .transform((v, ctx) => {
    const normalized = normalizePhone(v);
    if (!normalized) {
      ctx.addIssue({ code: "custom", message: "Enter a valid Sri Lankan mobile number (07XXXXXXXX)" });
      return z.NEVER;
    }
    return normalized;
  });

// ---------- Public check-in ----------
export const lookupSchema = z.object({
  token: trimmed(100).min(1),
  phone: phoneSchema,
});

export const submitSchema = z.object({
  attendance: z
    .array(z.object({ memberId: z.string().min(1).max(50), status: z.enum(["PRESENT", "ABSENT"]) }))
    .min(1)
    .max(10),
  productDetails: optionalText(3000),
  currentStage: z.enum(STAGES),
  isFullyBuilt: z.boolean(),
  completionPercent: z.number().int().min(0).max(100),
  progressNote: optionalText(500),
  demoUrl: optionalUrl,
  repoUrl: optionalUrl,
});

// ---------- Admin auth ----------
export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(1).max(200),
});

export const createUserSchema = z.object({
  name: trimmed(100).min(1),
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
  role: z.enum(["ADMIN", "VOLUNTEER"]),
});

// ---------- Teams ----------
export const memberInputSchema = z.object({
  name: trimmed(100).min(1, "Member name is required"),
  phone: phoneSchema,
  regNo: optionalText(50),
  isLeader: z.boolean().default(false),
});

export const createTeamSchema = z.object({
  name: trimmed(100).min(1, "Team name is required"),
  projectTitle: trimmed(200).min(1, "Project title is required"),
  track: optionalText(100),
  abstract: optionalText(5000),
  productDetails: optionalText(3000),
  members: z.array(memberInputSchema).max(6, "A team can have at most 6 members").default([]),
});

export const updateTeamSchema = z.object({
  name: trimmed(100).min(1).optional(),
  projectTitle: trimmed(200).min(1).optional(),
  track: optionalText(100).optional(),
  abstract: optionalText(5000).optional(),
  productDetails: optionalText(3000).optional(),
  currentStage: z.enum(STAGES).optional(),
  isFullyBuilt: z.boolean().optional(),
  completionPercent: z.number().int().min(0).max(100).optional(),
  progressNote: optionalText(500).optional(),
  demoUrl: optionalUrl.optional(),
  repoUrl: optionalUrl.optional(),
});

export const updateMemberSchema = memberInputSchema.partial();

export const teamListQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  stage: z.enum(STAGES).optional(),
  fullyBuilt: z.enum(["true", "false"]).optional(),
  sessionId: z.string().max(50).optional(),
  checkedIn: z.enum(["true", "false"]).optional(),
  sort: z.enum(["name", "updatedAt", "completionPercent"]).default("name"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(20),
});

export const importRowSchema = z.object({
  teamName: z.string().default(""),
  projectTitle: z.string().default(""),
  track: z.string().default(""),
  abstract: z.string().default(""),
  memberName: z.string().default(""),
  phone: z.string().default(""),
  regNo: z.string().default(""),
  isLeader: z.union([z.string(), z.boolean()]).default(""),
});

export const importSchema = z.object({
  rows: z.array(importRowSchema).min(1, "The CSV has no rows").max(2000),
});

// ---------- Sessions ----------
export const createSessionSchema = z
  .object({
    name: trimmed(100).min(1, "Session name is required"),
    type: z.enum(["FIRST", "SECOND"]),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
    startsAt: z.iso.datetime({ offset: true }).nullish(),
    endsAt: z.iso.datetime({ offset: true }).nullish(),
    isActive: z.boolean().default(true),
  })
  .refine((s) => !s.startsAt || !s.endsAt || new Date(s.startsAt) < new Date(s.endsAt), {
    message: "End time must be after start time",
    path: ["endsAt"],
  });

export const updateSessionSchema = z.object({
  name: trimmed(100).min(1).optional(),
  type: z.enum(["FIRST", "SECOND"]).optional(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  startsAt: z.iso.datetime({ offset: true }).nullish(),
  endsAt: z.iso.datetime({ offset: true }).nullish(),
  isActive: z.boolean().optional(),
});

export const overrideAttendanceSchema = z.object({
  attendance: z
    .array(z.object({ memberId: z.string().min(1).max(50), status: z.enum(["PRESENT", "ABSENT"]) }))
    .min(1)
    .max(10),
});
