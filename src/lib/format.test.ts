import { describe, expect, it } from "vitest";
import {
  auditStatusLabel,
  coverageLabel,
  formatDuration,
  inaccessibleReasonLabel,
  serviceStateLabel,
} from "./format";

describe("format helpers", () => {
  it("formats durations cleanly", () => {
    expect(formatDuration(450)).toBe("450 ms");
    expect(formatDuration(1250)).toBe("1.25 s");
  });

  it("maps status and coverage labels honestly", () => {
    expect(auditStatusLabel("completed_with_errors")).toBe("Completed with issues");
    expect(serviceStateLabel("running")).toBe("Running");
    expect(coverageLabel("rule_includes_parent")).toBe("Include rule matched");
    expect(inaccessibleReasonLabel("permission_denied")).toBe("Permission denied");
  });
});
