import { describe, expect, it } from "vitest";
import { createSessionSchema, lookupSchema, submitSchema } from "../src/validators/schemas";

describe("lookupSchema", () => {
  it("normalizes phone", () => {
    expect(lookupSchema.parse({ token: "abc", phone: "0771234567" }).phone).toBe("+94771234567");
  });
  it("rejects invalid phone", () => {
    expect(lookupSchema.safeParse({ token: "abc", phone: "123" }).success).toBe(false);
  });
});

describe("submitSchema", () => {
  const base = {
    attendance: [{ memberId: "m1", status: "PRESENT" }],
    currentStage: "DEVELOPMENT",
    isFullyBuilt: false,
    completionPercent: 50,
  };
  it("turns empty strings into null", () => {
    const parsed = submitSchema.parse({ ...base, demoUrl: "", progressNote: "  " });
    expect(parsed.demoUrl).toBeNull();
    expect(parsed.progressNote).toBeNull();
  });
  it("rejects non-http URLs", () => {
    expect(submitSchema.safeParse({ ...base, repoUrl: "javascript:alert(1)" }).success).toBe(false);
  });
  it("rejects percent above 100", () => {
    expect(submitSchema.safeParse({ ...base, completionPercent: 120 }).success).toBe(false);
  });
});

describe("createSessionSchema", () => {
  it("rejects end before start", () => {
    const r = createSessionSchema.safeParse({
      name: "S",
      type: "FIRST",
      date: "2026-12-01",
      startsAt: "2026-12-01T10:00:00+05:30",
      endsAt: "2026-12-01T09:00:00+05:30",
    });
    expect(r.success).toBe(false);
  });
});
