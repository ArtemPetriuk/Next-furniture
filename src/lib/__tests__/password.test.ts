import { describe, expect, it } from "vitest";
import { validateNewPassword } from "@/lib/password-change";

describe("validateNewPassword", () => {
  it("accepts 6 to 72 characters", () => {
    expect(validateNewPassword("123456")).toBeNull();
    expect(validateNewPassword("a".repeat(72))).toBeNull();
  });

  it("rejects too short, too long and non-text values", () => {
    expect(validateNewPassword("12345")).toMatch(/co najmniej 6/);
    expect(validateNewPassword("a".repeat(73))).toMatch(/maksymalnie 72/);
    expect(validateNewPassword(undefined)).not.toBeNull();
    expect(validateNewPassword(123456)).not.toBeNull();
  });

  it("counts the 72 limit in UTF-8 bytes, as bcrypt does", () => {
    expect(validateNewPassword("ą".repeat(36))).toBeNull();
    expect(validateNewPassword("ą".repeat(37))).toMatch(/za długie/);
  });
});
