import { describe, expect, it } from "vitest";
import { maskName, maskPhone, normalizePhone } from "../src/utils/phone";
import { toCsv } from "../src/utils/csv";

describe("normalizePhone", () => {
  it.each([
    ["0771234567", "+94771234567"],
    ["771234567", "+94771234567"],
    ["94771234567", "+94771234567"],
    ["+94771234567", "+94771234567"],
    ["077 123 4567", "+94771234567"],
    ["077-123-4567", "+94771234567"],
  ])("normalizes %s", (input, expected) => {
    expect(normalizePhone(input)).toBe(expected);
  });

  it.each(["", "12345", "0112345678", "07712345", "077123456789", "abc", "+9177123456"])("rejects %s", (input) => {
    expect(normalizePhone(input)).toBeNull();
  });
});

describe("masking", () => {
  it("masks phone", () => expect(maskPhone("+94771234567")).toBe("077***4567"));
  it("masks first word of name", () => expect(maskName("Kabeshan R.")).toBe("K******n R."));
  it("keeps short names", () => expect(maskName("Al")).toBe("Al"));
});

describe("toCsv", () => {
  it("escapes quotes, commas and formulas", () => {
    const csv = toCsv(["a", "b"], [['he said "hi", ok', "=SUM(A1)"]]);
    expect(csv).toContain('"he said ""hi"", ok"');
    expect(csv).toContain("'=SUM(A1)");
  });
});
